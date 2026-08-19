import mysql from "mysql2/promise";
import { config } from "./config.js";

let pool = null;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: config.magnus.host,
      user: config.magnus.user,
      password: config.magnus.password,
      database: config.magnus.database,
      waitForConnections: true,
      connectionLimit: 3,
    });
  }
  return pool;
}

export async function getUserByUsername(username) {
  const u = String(username || "").trim();
  if (!u) return null;
  const db = getPool();
  const [rows] = await db.execute(
    `SELECT u.id, u.username, u.credit, u.active, p.name AS plan_name
     FROM pkg_user u
     LEFT JOIN pkg_plan p ON p.id = u.id_plan
     WHERE u.username = ?
     LIMIT 1`,
    [u]
  );
  return rows[0] || null;
}

export async function getBalance(magnusUserId) {
  const db = getPool();
  const [rows] = await db.execute("SELECT credit FROM pkg_user WHERE id = ?", [magnusUserId]);
  return parseFloat(rows[0]?.credit || 0);
}

export function formatUsd(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

export async function getAccountSnapshot(username) {
  const user = await getUserByUsername(username);
  if (!user) return null;
  const credit = parseFloat(user.credit || 0);
  return {
    id: user.id,
    username: user.username,
    credit,
    active: user.active === 1,
    planName: user.plan_name || "—",
  };
}
