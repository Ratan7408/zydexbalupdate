# Zydex Topup Bot (balance updates)

Telegram bot for **client groups** — posts Magnus billing balance on demand and on a schedule. **No crypto top-up or auto-credit** (balance display only).

## Setup

```bash
cd /root/zydextopup-bot
cp .env.example .env
# Edit .env — set TELEGRAM_BOT_TOKEN and MAGNUS_DB_PASS
npm install
npm start
```

## Commands

| Command | Who | Description |
|---------|-----|-------------|
| `/balance [username]` | Anyone in group | All linked balances, or one account |
| `/help` | Anyone | Help text |
| `/link <username>` | Admin only | Add Magnus account (multiple per group) |
| `/unlink <username>` | Admin only | Remove one account |
| `/unlink all` | Admin only | Remove all accounts in group |
| `/accounts` | Anyone | List linked usernames |
| `/status` | Anyone | Full link details |
| `/groups` | Admin only | List all linked groups (DM or group) |

## Scheduled posts (IST)

Automatic balance message in each linked group at:

- 6:00 PM
- 10:00 PM
- 2:00 AM
- 6:00 AM

## systemd (optional)

```ini
[Unit]
Description=Zydex Topup Balance Bot
After=network.target mariadb.service

[Service]
Type=simple
WorkingDirectory=/root/zydextopup-bot
ExecStart=/usr/bin/node src/index.js
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

## Data

Group links are stored in `data/groups.json`.
