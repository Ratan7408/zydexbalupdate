import { config } from "./config.js";
import { formatUsd } from "./magnus.js";

export function helpText() {
  return (
    `*Welcome to ${config.brandName}*\n\n` +
    `This bot posts your *Magnus billing balance* in this group.\n` +
    `No crypto top-up here — balance updates only.\n\n` +
    `*Check balance*\n` +
    `/balance — all linked accounts\n` +
    `/balance username — one account\n\n` +
    `*Automatic updates*\n` +
    `Balance is posted every 4 hours from *6 PM to 6 AM IST*:\n` +
    `6 PM · 10 PM · 2 AM · 6 AM\n\n` +
    `*Admin setup*\n` +
    `/link username — add a Magnus account \\(multiple allowed\\)\n` +
    `/unlink username — remove one account\n` +
    `/unlink all — remove every account in this group\n` +
    `/accounts — list linked usernames\n` +
    `/status — full details\n\n` +
    `Type /help anytime.`
  );
}

export function balanceMessage(snapshot, { title = "Balance", scheduled = false } = {}) {
  const status = snapshot.active ? "Active" : "Inactive";
  const prefix = scheduled ? "Scheduled balance update" : title;
  return (
    `*${prefix}*\n\n` +
    `Account: \`${snapshot.username}\`\n` +
    `Plan: ${snapshot.planName}\n` +
    `Status: ${status}\n` +
    `Balance: *${formatUsd(snapshot.credit)}*\n` +
    `_Updated ${istNow()}_`
  );
}

export function multiBalanceMessage(snapshots, { scheduled = false } = {}) {
  const prefix = scheduled ? "Scheduled balance update" : "Balance";
  const lines = snapshots.map((s) => {
    const status = s.active ? "Active" : "Inactive";
    return (
      `• \`${s.username}\` — *${formatUsd(s.credit)}*\n` +
      `  Plan: ${s.planName} · ${status}`
    );
  });
  const total = snapshots.reduce((sum, s) => sum + s.credit, 0);
  return (
    `*${prefix}* · ${snapshots.length} account${snapshots.length === 1 ? "" : "s"}\n\n` +
    lines.join("\n\n") +
    `\n\n*Combined:* ${formatUsd(total)}\n` +
    `_Updated ${istNow()}_`
  );
}

function istNow() {
  return new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) + " IST";
}

export function notLinkedMessage() {
  return (
    "This group has no Magnus accounts linked yet.\n\n" +
    "Ask the admin to run:\n" +
    "/link <magnus_username>\n\n" +
    "You can link multiple accounts in the same group."
  );
}
