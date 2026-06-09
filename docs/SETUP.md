# Complete Setup Guide

This guide walks you through adding **Rust Clan Bot** to your Discord server from scratch. No prior bot experience required.

**Time needed:** ~15–20 minutes

---

## Table of contents

1. [Create the Discord application](#1-create-the-discord-application)
2. [Invite the bot to your server](#2-invite-the-bot-to-your-server)
3. [Prepare your Discord server](#3-prepare-your-discord-server)
4. [Copy all the IDs you need](#4-copy-all-the-ids-you-need)
5. [Install and configure the bot](#5-install-and-configure-the-bot)
6. [Register slash commands](#6-register-slash-commands)
7. [Start the bot](#7-start-the-bot)
8. [Configure the clan system in Discord](#8-configure-the-clan-system-in-discord)
9. [Test with a second account](#9-test-with-a-second-account)
10. [Keep the bot online (hosting)](#10-keep-the-bot-online-hosting)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Create the Discord application

1. Open **[discord.com/developers/applications](https://discord.com/developers/applications)**
2. Click **New Application**
3. Name it (e.g. `My Rust Clans`) → **Create**

### Get your bot token

1. Open your application → **Bot** (left sidebar)
2. Click **Reset Token** → confirm → **copy the token**
3. **Save it somewhere safe** — you won't see it again. This is `DISCORD_TOKEN`.

> Never share your token or commit it to GitHub. If leaked, reset it immediately in the Developer Portal.

### Enable intents

Still on the **Bot** page, scroll to **Privileged Gateway Intents**:

- Turn **ON**: **Server Members Intent**
- **Message Content Intent** is optional (not required for this bot)

Click **Save Changes**.

### Get your Application ID

1. Go to **General Information**
2. Copy **Application ID** — this is `CLIENT_ID`

---

## 2. Invite the bot to your server

Use this invite link. Replace `YOUR_CLIENT_ID` with the Application ID from step 1:

```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=268823632&scope=bot%20applications.commands
```

1. Paste the URL in your browser
2. Choose your Rust Discord server
3. Click **Authorize**
4. Complete the captcha

The bot should now appear **offline** in your member list (it comes online after you start it in step 7).

### What those permissions do

| Permission | Used for |
|------------|----------|
| Manage Roles | Create clan roles, give Verified role |
| Manage Channels | Create ticket + clan channels |
| Send Messages | Replies and panels |
| Embed Links | Rich embeds (server status, clan info) |
| Read Message History | Ticket channels |
| Use Application Commands | Slash commands |

---

## 3. Prepare your Discord server

Create channels and roles **before** starting the bot.

### Channels

| Channel / Category | Purpose |
|--------------------|---------|
| Category: `Clans` | Bot creates private clan text/voice here |
| `#clan-hub` (inside Clans) | Where you run `/setup panel` |
| Category: `Tickets` | Private ticket channels |
| `#welcome` | Bot sends welcome messages here |
| `#applications` | Whitelist apps forwarded here (name must match) |

### Roles

Create these in **Server Settings → Roles**:

| Role | Color | Purpose |
|------|-------|---------|
| `Verified` | Green | Given when players link Steam |
| `Clan Leader` | Gold | Badge for clan creators |
| `Staff` | Red/Blue | Can see all tickets |

### Bot role position

**Critical:** In **Server Settings → Roles**, drag your **bot's role** **above**:

- Verified
- Clan Leader
- Staff
- Any clan roles the bot will create

If the bot's role is too low, you'll get "Missing Permissions" when assigning roles or creating channels.

---

## 4. Copy all the IDs you need

Enable **Developer Mode** in Discord:

**User Settings → App Settings → Advanced → Developer Mode → ON**

Then right-click items and **Copy ID**:

| ID | How to copy | `.env` variable |
|----|-------------|-----------------|
| Server ID | Right-click server icon → Copy Server ID | `GUILD_ID` |
| Verified role | Right-click role → Copy Role ID | `VERIFIED_ROLE_ID` |
| Clan Leader role | Right-click role → Copy Role ID | `CLAN_LEADER_ROLE_ID` |
| Staff role | Right-click role → Copy Role ID | `STAFF_ROLE_ID` |
| Tickets category | Right-click category → Copy Channel ID | `TICKET_CATEGORY_ID` |
| Clans category | Right-click category → Copy Channel ID | `CLAN_CATEGORY_ID` |

---

## 5. Install and configure the bot

### Install Node.js

Download **LTS** from [nodejs.org](https://nodejs.org/) if you don't have it.

Check:

```bash
node -v   # should be v18 or higher
```

### Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/rust-clan-bot.git
cd rust-clan-bot
npm install
```

### Create your `.env` file

```bash
cp .env.example .env
```

Open `.env` in any text editor and fill in:

```env
# Required — bot won't start without these
DISCORD_TOKEN=paste_your_bot_token_here
CLIENT_ID=paste_application_id_here
GUILD_ID=paste_server_id_here

# Recommended — for full functionality
VERIFIED_ROLE_ID=paste_role_id
CLAN_LEADER_ROLE_ID=paste_role_id
STAFF_ROLE_ID=paste_role_id
TICKET_CATEGORY_ID=paste_category_id
CLAN_CATEGORY_ID=paste_category_id

# Your Rust server (optional — for /server and /connect)
RUST_SERVER_IP=your.server.ip
RUST_SERVER_QUERY_PORT=28017
SERVER_NAME=My Rust Server
CONNECT_STRING=connect your.server.ip:28015
```

Save the file.

---

## 6. Register slash commands

Slash commands must be registered with Discord once (and again after you add new commands):

```bash
npm run deploy-commands
```

**Expected output:**

```
📡 Registering XX slash commands for guild YOUR_GUILD_ID…
✅ Done! XX commands are live in your server.
```

In Discord, type `/` in any channel — you should see `/help`, `/clan`, `/setup`, etc.

> Commands are registered to **one server** (`GUILD_ID`). This is instant. For a public multi-server bot you'd change the deploy script — this project targets one Rust community per instance.

---

## 7. Start the bot

**Development** (auto-restarts on code changes):

```bash
npm run dev
```

**Production:**

```bash
npm run build
npm start
```

When you see `Logged in as YourBot#1234`, the bot is **online** in Discord.

---

## 8. Configure the clan system in Discord

Run these commands **in your server** as an administrator:

### Step 1 — Read the checklist

```
/setup wizard
```

### Step 2 — Point the bot at your categories and roles

```
/setup clan-category     → select your "Clans" category
/setup leader-role       → select "Clan Leader" role (if not in .env)
/setup admin-role        → select who can run /clan admin
```

### Step 3 — Enable automation

```
/setup auto-roles enabled:true
/setup auto-channels enabled:true
/setup max-size size:8
/setup cooldown hours:24
```

### Step 4 — Post the clan panel

Go to `#clan-hub` and run:

```
/setup panel
```

This posts a permanent embed with buttons:

- **Create Clan** — opens a form (name, tag, color)
- **View Clans** — list all clans
- **My Clan** — your clan info
- **Join Clan** — pick a recruiting clan
- **Leave Clan** — leave current clan

### Step 5 — Verify config

```
/setup view
```

---

## 9. Test with a second account

1. On a test account (or ask a friend):
   - `/link set steamid:7656119XXXXXXXXXX`  
     Find Steam64 at [steamid.io](https://steamid.io) — use the **steamID64** value
   - Check they received the **Verified** role
2. Create a clan via the panel or:
   ```
   /clan create name:TestClan tag:TC color:CD412B
   ```
3. Verify:
   - Colored `[TC]` role appeared
   - Private channels in Clans category (if auto-channels enabled)
   - `/clan info` shows the roster

---

## 10. Keep the bot online (hosting)

The bot only works while the process is running.

### Option A — Your PC (testing)

Keep the terminal open with `npm run dev` or `npm start`.

### Option B — VPS (recommended for communities)

On a Linux VPS:

```bash
npm run build
npm install -g pm2
pm2 start dist/index.js --name rust-clan-bot
pm2 save
pm2 startup
```

### Option C — Windows background

Use [pm2 for Windows](https://pm2.keymetrics.io/) or run as a Windows Service.

### Backups

Back up `data/clanbot.db` regularly — it contains all clans, members, Steam links, and settings.

---

## 11. Troubleshooting

### "Missing DISCORD_TOKEN" or bot won't start

- Ensure `.env` exists in the project root (same folder as `package.json`)
- No quotes around values in `.env`
- Token was copied correctly with no extra spaces

### Commands don't show up in Discord

1. Run `npm run deploy-commands` again
2. Confirm `GUILD_ID` matches the server you're testing in
3. Wait 30–60 seconds and restart Discord (Ctrl+R)
4. Confirm the bot has `applications.commands` scope (use the invite link from section 2)

### "Missing Access" or "Missing Permissions"

- Move bot role higher in the role list
- Re-invite with the correct permission link
- Bot needs **Manage Roles** and **Manage Channels**

### Bot assigns Verified but not clan roles

- Bot role must be **above** clan roles it creates
- Run `/setup auto-roles enabled:true`

### `/link set` says invalid Steam ID

Steam64 IDs are **17 digits** starting with `7656119`.

Example: `76561198012345678`

Get yours at [steamid.io](https://steamid.io) → paste the **steamID64** value.

### `/server` always shows offline

- `RUST_SERVER_QUERY_PORT` is usually game port + 2 (default `28017`)
- Host firewall must allow **UDP** on the query port
- Some hosts disable queries — check with your server provider

### `npm install` fails on `better-sqlite3` (Windows)

Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with **Desktop development with C++**, then:

```bash
npm install
```

Or use **Node.js LTS** from nodejs.org (not an outdated install).

### Clan panel buttons don't work

- Only the message posted by `/setup panel` has working buttons
- If you delete it, run `/setup panel` again
- Bot must be online when buttons are clicked

### Database / data issues

- Data lives in `data/clanbot.db`
- To reset everything: stop bot, delete `data/clanbot.db`, restart (all clans/links lost)
- Old `data/store.json` migrates automatically on first run

---

## Need help?

1. Double-check this guide and your `.env`
2. Run `/setup view` and `/help` in Discord
3. Open a GitHub issue with:
   - What you tried
   - Error message (redact your token!)
   - OS (Windows/Linux) and Node version (`node -v`)
