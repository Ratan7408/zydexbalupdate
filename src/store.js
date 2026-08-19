import fs from "fs/promises";
import path from "path";
import { config } from "./config.js";

async function ensureDataDir() {
  await fs.mkdir(path.dirname(config.dataFile), { recursive: true });
}

function normalizeGroup(raw) {
  if (!raw) return { title: "", accounts: [] };
  if (Array.isArray(raw.accounts)) {
    return { title: raw.title || "", accounts: raw.accounts };
  }
  if (raw.magnusUsername) {
    return {
      title: raw.title || "",
      accounts: [
        {
          magnusUsername: raw.magnusUsername,
          magnusUserId: raw.magnusUserId,
          linkedBy: raw.linkedBy,
          linkedAt: raw.linkedAt || new Date().toISOString(),
        },
      ],
    };
  }
  return { title: raw.title || "", accounts: [] };
}

export async function loadGroups() {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(config.dataFile, "utf8");
    const parsed = JSON.parse(raw);
    const normalized = {};
    for (const [chatId, entry] of Object.entries(parsed)) {
      normalized[chatId] = normalizeGroup(entry);
    }
    return normalized;
  } catch {
    return {};
  }
}

export async function saveGroups(groups) {
  await ensureDataDir();
  await fs.writeFile(config.dataFile, JSON.stringify(groups, null, 2));
}

export async function getGroup(chatId) {
  const groups = await loadGroups();
  const group = groups[String(chatId)];
  if (!group || !group.accounts.length) return null;
  return group;
}

export async function getGroupAccounts(chatId) {
  const group = await getGroup(chatId);
  return group?.accounts || [];
}

export async function linkAccount(chatId, { magnusUsername, magnusUserId, linkedBy, title }) {
  const groups = await loadGroups();
  const key = String(chatId);
  const group = groups[key] || { title: "", accounts: [] };

  if (title) group.title = title;

  const exists = group.accounts.some(
    (a) => a.magnusUsername.toLowerCase() === magnusUsername.toLowerCase()
  );
  if (exists) {
    return { group, added: false, reason: "already_linked" };
  }

  group.accounts.push({
    magnusUsername,
    magnusUserId,
    linkedBy: String(linkedBy),
    linkedAt: new Date().toISOString(),
  });

  groups[key] = group;
  await saveGroups(groups);
  return { group, added: true };
}

export async function unlinkAccount(chatId, magnusUsername) {
  const groups = await loadGroups();
  const key = String(chatId);
  const group = groups[key];
  if (!group) return { removed: false, reason: "not_linked" };

  const before = group.accounts.length;
  group.accounts = group.accounts.filter(
    (a) => a.magnusUsername.toLowerCase() !== magnusUsername.toLowerCase()
  );

  if (group.accounts.length === before) {
    return { removed: false, reason: "account_not_found" };
  }

  if (group.accounts.length === 0) {
    delete groups[key];
  } else {
    groups[key] = group;
  }
  await saveGroups(groups);
  return { removed: true, username: magnusUsername };
}

export async function unlinkAllAccounts(chatId) {
  const groups = await loadGroups();
  const key = String(chatId);
  const group = groups[key];
  if (!group?.accounts?.length) return { removed: false, count: 0 };

  const count = group.accounts.length;
  delete groups[key];
  await saveGroups(groups);
  return { removed: true, count };
}

/** Flat list for scheduler: one row per chat+account */
export async function listLinkedGroups() {
  const groups = await loadGroups();
  const rows = [];
  for (const [chatId, group] of Object.entries(groups)) {
    for (const account of group.accounts) {
      rows.push({
        chatId,
        title: group.title,
        ...account,
      });
    }
  }
  return rows;
}

/** Unique chats that have at least one account */
export async function listLinkedChats() {
  const groups = await loadGroups();
  return Object.entries(groups)
    .filter(([, g]) => g.accounts?.length)
    .map(([chatId, group]) => ({ chatId, title: group.title, accounts: group.accounts }));
}
