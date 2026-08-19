import { Telegraf } from "telegraf";
import { config, isAdmin } from "./config.js";
import { getAccountSnapshot } from "./magnus.js";
import {
  getGroup,
  getGroupAccounts,
  linkAccount,
  unlinkAccount,
  unlinkAllAccounts,
  listLinkedChats,
} from "./store.js";
import { helpText, balanceMessage, multiBalanceMessage, notLinkedMessage } from "./messages.js";
import { startBalanceScheduler } from "./scheduler.js";
import { registerBotCommands } from "./commands.js";

async function fetchSnapshotsForChat(chatId, filterUsername) {
  const accounts = await getGroupAccounts(chatId);
  if (!accounts.length) return { accounts: [], snapshots: [], missing: [] };

  const filtered = filterUsername
    ? accounts.filter((a) => a.magnusUsername.toLowerCase() === filterUsername.toLowerCase())
    : accounts;

  if (filterUsername && !filtered.length) {
    return { accounts, snapshots: [], missing: [], notFound: filterUsername };
  }

  const snapshots = [];
  const missing = [];
  for (const account of filtered) {
    const snapshot = await getAccountSnapshot(account.magnusUsername);
    if (snapshot) snapshots.push(snapshot);
    else missing.push(account.magnusUsername);
  }
  return { accounts: filtered, snapshots, missing };
}

async function replyBalance(ctx) {
  const chatId = ctx.chat?.id;
  if (!chatId) return;

  const parts = (ctx.message?.text || "").trim().split(/\s+/);
  const filterUsername = parts[1] || null;

  const { snapshots, missing, notFound } = await fetchSnapshotsForChat(chatId, filterUsername);

  if (notFound) {
    await ctx.reply(`Account \`${notFound}\` is not linked in this group.`, { parse_mode: "Markdown" });
    return;
  }

  if (!snapshots.length && !missing.length) {
    await ctx.reply(notLinkedMessage());
    return;
  }

  if (snapshots.length === 1) {
    await ctx.reply(balanceMessage(snapshots[0]), { parse_mode: "Markdown" });
  } else if (snapshots.length > 1) {
    await ctx.reply(multiBalanceMessage(snapshots), { parse_mode: "Markdown" });
  }

  if (missing.length) {
    await ctx.reply(
      `Not found in Magnus: ${missing.map((u) => `\`${u}\``).join(", ")}\nAdmin: /unlink <username>`,
      { parse_mode: "Markdown" }
    );
  }
}

async function start() {
  if (!config.botToken) {
    console.error("TELEGRAM_BOT_TOKEN missing — add it to .env");
    process.exit(1);
  }

  const bot = new Telegraf(config.botToken);

  bot.start(async (ctx) => {
    const inGroup = ctx.chat?.type === "group" || ctx.chat?.type === "supergroup";
    if (inGroup) {
      await ctx.reply(helpText(), { parse_mode: "Markdown" });
      if (isAdmin(ctx.from?.id)) {
        await ctx.reply("Admin: /link <username> — add one or more Magnus accounts to this group.");
      }
      return;
    }
    await ctx.reply(
      `${helpText()}\n\n_Add me to a client group, then run /link as admin._`,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("help", (ctx) => ctx.reply(helpText(), { parse_mode: "Markdown" }));

  bot.command("balance", (ctx) => replyBalance(ctx));

  bot.command("accounts", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const accounts = await getGroupAccounts(chatId);
    if (!accounts.length) {
      await ctx.reply(notLinkedMessage());
      return;
    }
    const lines = await Promise.all(
      accounts.map(async (a) => {
        const snap = await getAccountSnapshot(a.magnusUsername);
        const bal = snap ? `$${snap.credit.toFixed(2)}` : "missing";
        return `• \`${a.magnusUsername}\` — ${bal}`;
      })
    );
    await ctx.reply(`*Linked accounts (${accounts.length})*\n\n${lines.join("\n")}`, {
      parse_mode: "Markdown",
    });
  });

  bot.command("link", async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      await ctx.reply("Only the bot admin can link groups.");
      return;
    }

    const chat = ctx.chat;
    if (chat?.type !== "group" && chat?.type !== "supergroup") {
      await ctx.reply("Use /link inside the client Telegram group.");
      return;
    }

    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const username = parts[1];
    if (!username) {
      await ctx.reply(
        "Usage: /link <magnus_username>\nExample: /link devbiology\n\nRun /link again for each extra account."
      );
      return;
    }

    const snapshot = await getAccountSnapshot(username);
    if (!snapshot) {
      await ctx.reply(`Magnus user \`${username}\` not found.`, { parse_mode: "Markdown" });
      return;
    }

    const result = await linkAccount(chat.id, {
      magnusUsername: snapshot.username,
      magnusUserId: snapshot.id,
      linkedBy: ctx.from.id,
      title: chat.title || "",
    });

    if (!result.added) {
      await ctx.reply(`\`${snapshot.username}\` is already linked in this group.`, {
        parse_mode: "Markdown",
      });
      return;
    }

    const total = result.group.accounts.length;
    await ctx.reply(
      `Linked \`${snapshot.username}\` · balance *$${snapshot.credit.toFixed(2)}*\n` +
        `This group now has *${total}* linked account${total === 1 ? "" : "s"}.\n\n` +
        `/balance — all balances · /accounts — list usernames`,
      { parse_mode: "Markdown" }
    );
  });

  bot.command("unlink", async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      await ctx.reply("Only the bot admin can unlink accounts.");
      return;
    }
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const parts = (ctx.message.text || "").trim().split(/\s+/);
    const target = parts[1];

    if (!target) {
      await ctx.reply("Usage:\n/unlink <username>\n/unlink all");
      return;
    }

    if (target.toLowerCase() === "all") {
      const result = await unlinkAllAccounts(chatId);
      if (!result.removed) {
        await ctx.reply("This group has no linked accounts.");
        return;
      }
      await ctx.reply(`Removed all ${result.count} linked account(s) from this group.`);
      return;
    }

    const result = await unlinkAccount(chatId, target);
    if (!result.removed) {
      if (result.reason === "not_linked") {
        await ctx.reply("This group has no linked accounts.");
      } else {
        await ctx.reply(`\`${target}\` is not linked in this group.`, { parse_mode: "Markdown" });
      }
      return;
    }
    await ctx.reply(`Unlinked \`${result.username}\` from this group.`, { parse_mode: "Markdown" });
  });

  bot.command("status", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return;
    const group = await getGroup(chatId);
    if (!group) {
      await ctx.reply(notLinkedMessage());
      return;
    }

    const lines = await Promise.all(
      group.accounts.map(async (a) => {
        const snap = await getAccountSnapshot(a.magnusUsername);
        const bal = snap ? `$${snap.credit.toFixed(2)}` : "missing";
        return (
          `• \`${a.magnusUsername}\` — ${bal}\n` +
          `  linked ${new Date(a.linkedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`
        );
      })
    );

    await ctx.reply(
      `*Group status*\n\n` +
        `Chat: ${group.title || chatId}\n` +
        `Accounts: ${group.accounts.length}\n\n` +
        lines.join("\n\n"),
      { parse_mode: "Markdown" }
    );
  });

  bot.command("groups", async (ctx) => {
    if (!isAdmin(ctx.from?.id)) {
      await ctx.reply("Admin only.");
      return;
    }
    const chats = await listLinkedChats();
    if (!chats.length) {
      await ctx.reply("No groups linked yet.");
      return;
    }
    const lines = chats.map((c) => {
      const names = c.accounts.map((a) => `\`${a.magnusUsername}\``).join(", ");
      return `• ${c.title || c.chatId}\n  ${names}`;
    });
    await ctx.reply(`*All linked groups*\n\n${lines.join("\n\n")}`, { parse_mode: "Markdown" });
  });

  bot.on("my_chat_member", async (ctx) => {
    const update = ctx.update.my_chat_member;
    if (!update) return;
    const status = update.new_chat_member?.status;
    if (status !== "member" && status !== "administrator") return;
    const chat = update.chat;
    if (chat.type !== "group" && chat.type !== "supergroup") return;
    await bot.telegram
      .sendMessage(chat.id, `Thanks for adding ${config.brandName}.\n\n${notLinkedMessage()}`, {
        parse_mode: "Markdown",
      })
      .catch(() => {});
  });

  bot.catch((err, ctx) => {
    console.error("Bot error:", err.message);
    ctx.reply("Something went wrong. Try /help").catch(() => {});
  });

  startBalanceScheduler(bot);

  await registerBotCommands(bot, config.adminId);

  await bot.launch({ dropPendingUpdates: true });
  console.log(`${config.brandName} bot running (admin ${config.adminId})`);

  const shutdown = (signal) => {
    try {
      bot.stop(signal);
    } catch {
      /* ignore */
    }
    setTimeout(() => process.exit(0), 1000);
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
