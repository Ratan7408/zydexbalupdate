/** Register / menu commands shown in Telegram chat input. */

const GROUP_COMMANDS = [
  { command: "balance", description: "Check balance (all or one account)" },
  { command: "accounts", description: "List linked Magnus usernames" },
  { command: "status", description: "Linked accounts & details" },
  { command: "help", description: "How to use this bot" },
  { command: "link", description: "Add Magnus account to this group" },
  { command: "unlink", description: "Remove account (or: unlink all)" },
  { command: "start", description: "Welcome message" },
];

const PRIVATE_COMMANDS = [
  { command: "help", description: "How to use this bot" },
  { command: "groups", description: "All linked groups (admin)" },
  { command: "start", description: "Welcome message" },
];

const ADMIN_COMMANDS = [
  ...GROUP_COMMANDS,
  { command: "groups", description: "All linked groups" },
];

export async function registerBotCommands(bot, adminId) {
  await bot.telegram.setMyCommands(GROUP_COMMANDS, {
    scope: { type: "all_group_chats" },
  });

  await bot.telegram.setMyCommands(PRIVATE_COMMANDS, {
    scope: { type: "all_private_chats" },
  });

  await bot.telegram.setMyCommands(ADMIN_COMMANDS, {
    scope: { type: "chat", chat_id: Number(adminId) },
  });

  console.log("Telegram / commands registered for groups, private chats, and admin");
}
