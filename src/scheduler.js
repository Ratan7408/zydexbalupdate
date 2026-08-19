import cron from "node-cron";
import { config } from "./config.js";
import { listLinkedChats } from "./store.js";
import { getAccountSnapshot } from "./magnus.js";
import { multiBalanceMessage } from "./messages.js";

/** 6 PM, 10 PM, 2 AM, 6 AM IST */
const CRON_SLOTS = ["0 18 * * *", "0 22 * * *", "0 2 * * *", "0 6 * * *"];

export function startBalanceScheduler(bot) {
  const run = async (label) => {
    const chats = await listLinkedChats();
    if (!chats.length) return;

    console.log(`[scheduler] ${label} — ${chats.length} group(s)`);

    for (const chat of chats) {
      try {
        const snapshots = [];
        const missing = [];

        for (const account of chat.accounts) {
          const snapshot = await getAccountSnapshot(account.magnusUsername);
          if (snapshot) snapshots.push(snapshot);
          else missing.push(account.magnusUsername);
        }

        if (snapshots.length) {
          await bot.telegram.sendMessage(
            chat.chatId,
            multiBalanceMessage(snapshots, { scheduled: true }),
            { parse_mode: "Markdown" }
          );
        }

        if (missing.length) {
          await bot.telegram.sendMessage(
            chat.chatId,
            `Could not find in Magnus: ${missing.map((u) => `\`${u}\``).join(", ")}`,
            { parse_mode: "Markdown" }
          );
        }
      } catch (err) {
        console.error(`[scheduler] chat ${chat.chatId}:`, err.message);
      }
    }
  };

  for (const expr of CRON_SLOTS) {
    cron.schedule(expr, () => run(expr), { timezone: config.timezone });
  }

  console.log(`Balance scheduler active (${config.timezone}): 6 PM, 10 PM, 2 AM, 6 AM`);
}
