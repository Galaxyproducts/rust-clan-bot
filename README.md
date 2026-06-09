# Rust Clan Bot

A free, self-hosted Discord bot for **Rust server communities**. Run your own clan system with roles, private channels, recruitment panels, server status, Steam linking, tickets, and whitelist applications — similar to paid bots like the [Codefling Discord Clan Bot](https://codefling.com/discord-bots/discord-clan-bot-discord-clans), but open source and under your control.

## Features

### Clan system
- **Clan panel** with buttons (create, view, join, leave) — post once with `/setup panel`
- **Colored clan roles** and optional **private text + voice channels**
- **Roster management** — invite, kick, promote, demote, transfer leadership
- **Recruitment posts** with an **Apply to Join** button
- **Admin tools** — force-disband, force-kick, edit clan name/tag/color
- **Member limits & cooldowns** — configurable per server
- **SQLite database** — clan data survives even if Discord roles are edited manually

### Rust server tools
- `/server` — live player count, map, ping (via gamedig)
- `/wipe` — wipe day countdown
- `/connect` — F1 console connect string

### Community tools
- `/link` — link Steam64 ID, auto **Verified** role
- `/ticket` — private support channels with close button
- `/apply` — whitelist applications to a staff channel
- `/setup wizard` — guided setup for server owners

---

## Quick start

> **Full walkthrough:** see **[docs/SETUP.md](docs/SETUP.md)** for screenshots-style step-by-step instructions (Developer Portal, invite URL, roles, channels, `.env`, first commands).

### Requirements

- [Node.js](https://nodejs.org/) **18 or newer**
- A Discord account and a server where you have **Administrator** (or Manage Server)
- (Optional) A Rust game server with query port open for `/server`

### 1. Get the code

```bash
git clone https://github.com/YOUR_USERNAME/rust-clan-bot.git
cd rust-clan-bot
```

### 2. Create your Discord bot

1. Go to [Discord Developer Portal](https://discord.com/developers/applications) → **New Application**
2. **Bot** tab → **Reset Token** → copy it (this is `DISCORD_TOKEN`)
3. Enable **Server Members Intent** under Privileged Gateway Intents
4. **General Information** → copy **Application ID** (this is `CLIENT_ID`)
5. Invite the bot using this URL (replace `YOUR_CLIENT_ID`):

```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=268823632&scope=bot%20applications.commands
```

| Permission | Why |
|------------|-----|
| Manage Roles | Clan roles, Verified role |
| Manage Channels | Tickets, clan channels |
| Send Messages / Embed Links | Panels, embeds |
| Read Message History | Ticket context |

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` — at minimum you need:

| Variable | Where to get it |
|----------|-----------------|
| `DISCORD_TOKEN` | Developer Portal → Bot → Token |
| `CLIENT_ID` | Developer Portal → General Information → Application ID |
| `GUILD_ID` | Right-click your server → Copy Server ID (enable Developer Mode in Discord settings) |

See [.env.example](.env.example) for every option with comments.

### 4. Install and run

```bash
npm install
npm run deploy-commands   # registers slash commands in your server
npm run dev               # start the bot (development)
```

For production:

```bash
npm run build
npm start
```

### 5. Set up in Discord

Run these as a server admin (in order):

```
/setup wizard
/setup clan-category      # pick your "Clans" category
/setup auto-roles enabled:true
/setup auto-channels enabled:true
/setup panel              # run in #clan-hub — posts the clan panel
```

Players then:

1. `/link set steamid:7656119XXXXXXXXXX`
2. Use the clan panel or `/clan create name:MyClan tag:MC color:CD412B`

---

## Server layout (recommended)

```
📁 Clans
  #clan-hub          ← run /setup panel here
📁 Tickets           ← ticket category (set TICKET_CATEGORY_ID)
#welcome
#applications        ← whitelist apps appear here
```

**Roles to create:**

| Role | Purpose |
|------|---------|
| Verified | Auto-given when players `/link set` |
| Clan Leader | Badge for clan creators |
| Staff | Can see and close all tickets |

**Important:** Drag the bot's role **above** Verified, Clan Leader, and any roles it needs to assign.

---

## Commands reference

### Setup (admin)

| Command | Description |
|---------|-------------|
| `/setup wizard` | Full setup checklist |
| `/setup panel` | Post persistent clan panel |
| `/setup view` | Show current config |
| `/setup clan-category` | Category for clan channels |
| `/setup auto-roles` | Toggle auto clan roles |
| `/setup auto-channels` | Toggle private clan channels |
| `/setup max-size` | Max members per clan |
| `/setup cooldown` | Hours between clan creates |

### Clan (members)

| Command | Description |
|---------|-------------|
| `/clan create` | Create clan (name, tag, color) |
| `/clan invite` | Invite a Discord user |
| `/clan kick` / `leave` / `disband` | Roster management |
| `/clan promote` / `demote` / `transfer` | Officers & leadership |
| `/clan info` / `list` | Clan details |
| `/clan recruit` | Post recruitment embed |

### Clan admin

| Command | Description |
|---------|-------------|
| `/clan admin list` | All clans on server |
| `/clan admin edit` | Change name/tag/color |
| `/clan admin force-disband` | Remove a clan |
| `/clan admin force-kick` | Remove a member |
| `/clan admin force-invite` | Add a member |

### Other

| Command | Description |
|---------|-------------|
| `/server` | Rust server status |
| `/wipe` | Wipe countdown |
| `/connect` | Connect string |
| `/link set` / `view` / `remove` | Steam linking |
| `/ticket` | Open support ticket |
| `/apply` | Whitelist application |
| `/stats` | Player info |
| `/help` | In-Discord help |

---

## Hosting

The bot must run 24/7 somewhere for it to stay online.

| Option | Notes |
|--------|-------|
| **Your PC** | Fine for testing — `npm run dev` |
| **VPS** (DigitalOcean, Hetzner, etc.) | Use `npm run build && npm start` with pm2 or systemd |
| **Railway / Render** | Set env vars in dashboard, use `npm start` as start command |

Keep `data/clanbot.db` backed up — it holds all clan and link data.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Commands don't appear | Run `npm run deploy-commands` again; wait up to 1 minute |
| `Missing DISCORD_TOKEN` | Copy `.env.example` → `.env` and fill in token |
| `401 Unauthorized` | Regenerate bot token in Developer Portal |
| Bot can't assign roles | Move bot role above Verified / clan roles in Server Settings → Roles |
| `/server` shows offline | Check `RUST_SERVER_QUERY_PORT`; firewall must allow UDP query |
| `better-sqlite3` install fails | Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) on Windows, or use Node 18+ LTS |

More detail: **[docs/SETUP.md](docs/SETUP.md)** → Troubleshooting section.

---

## Project structure

```
rust-clan-bot/
├── src/
│   ├── commands/       # Slash commands
│   ├── events/         # ready, interactions, clan panel
│   ├── services/       # Rust query, clan logic, guild config
│   ├── database/       # SQLite
│   └── index.ts        # Entry point
├── data/               # Created at runtime (gitignored)
├── docs/SETUP.md       # Full setup guide
├── .env.example        # Environment template
└── README.md
```

---

## Tech stack

- [discord.js](https://discord.js.org/) 14
- TypeScript
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [gamedig](https://www.npmjs.com/package/gamedig) (Rust server queries)

---

## License

[MIT](LICENSE) — free to use, modify, and host for your community.

---

## Contributing

Issues and pull requests welcome. See **[docs/SETUP.md](docs/SETUP.md)** before opening a "bot won't start" issue — most problems are `.env` or Discord permission related.
