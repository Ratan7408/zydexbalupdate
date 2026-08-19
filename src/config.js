import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const config = {
  botToken: process.env.TELEGRAM_BOT_TOKEN || "",
  adminId: String(process.env.ADMIN_TELEGRAM_ID || "1414108317"),
  brandName: process.env.BRAND_NAME || "Zydex Billing",
  magnus: {
    host: process.env.MAGNUS_DB_HOST || "127.0.0.1",
    database: process.env.MAGNUS_DB_NAME || "mbilling",
    user: process.env.MAGNUS_DB_USER || "mbillingUser",
    password: process.env.MAGNUS_DB_PASS || "",
  },
  dataFile: path.join(__dirname, "..", "data", "groups.json"),
  timezone: "Asia/Kolkata",
};

export function isAdmin(userId) {
  return String(userId) === config.adminId;
}
