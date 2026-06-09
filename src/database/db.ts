import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "clanbot.db");
const legacyJsonPath = path.join(dataDir, "store.json");

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    admin_role_id TEXT,
    clan_category_id TEXT,
    auto_clan_channels INTEGER NOT NULL DEFAULT 1,
    auto_clan_roles INTEGER NOT NULL DEFAULT 1,
    max_clan_size INTEGER NOT NULL DEFAULT 8,
    create_cooldown_hours INTEGER NOT NULL DEFAULT 24,
    leader_role_id TEXT,
    panel_channel_id TEXT,
    panel_message_id TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS steam_links (
    discord_id TEXT PRIMARY KEY,
    steam_id TEXT NOT NULL UNIQUE,
    steam_name TEXT,
    linked_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS clans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    tag TEXT NOT NULL UNIQUE,
    leader_id TEXT NOT NULL,
    color INTEGER NOT NULL DEFAULT 13631531,
    role_id TEXT,
    text_channel_id TEXT,
    voice_channel_id TEXT,
    recruitment_message TEXT,
    recruitment_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS clan_members (
    clan_id INTEGER NOT NULL,
    discord_id TEXT NOT NULL,
    rank TEXT NOT NULL DEFAULT 'member' CHECK(rank IN ('leader', 'officer', 'member')),
    joined_at TEXT NOT NULL,
    PRIMARY KEY (clan_id, discord_id),
    FOREIGN KEY (clan_id) REFERENCES clans(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS cooldowns (
    discord_id TEXT NOT NULL,
    action TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    PRIMARY KEY (discord_id, action)
  );

  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL,
    steam_id TEXT,
    age INTEGER NOT NULL,
    hours INTEGER NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_clan_members_discord ON clan_members(discord_id);
`);

export type ClanRank = "leader" | "officer" | "member";

export interface SteamLink {
  discord_id: string;
  steam_id: string;
  steam_name: string | null;
  linked_at: string;
}

export interface Clan {
  id: number;
  name: string;
  tag: string;
  leader_id: string;
  color: number;
  role_id: string | null;
  text_channel_id: string | null;
  voice_channel_id: string | null;
  recruitment_message: string | null;
  recruitment_active: boolean;
  created_at: string;
}

export interface ClanMember {
  clan_id: number;
  discord_id: string;
  rank: ClanRank;
  joined_at: string;
}

export interface Application {
  id: number;
  discord_id: string;
  steam_id: string | null;
  age: number;
  hours: number;
  reason: string;
  status: string;
  created_at: string;
}

export interface GuildSettings {
  guild_id: string;
  admin_role_id: string | null;
  clan_category_id: string | null;
  auto_clan_channels: boolean;
  auto_clan_roles: boolean;
  max_clan_size: number;
  create_cooldown_hours: number;
  leader_role_id: string | null;
  panel_channel_id: string | null;
  panel_message_id: string | null;
}

interface PanelMessage {
  channel_id: string;
  message_id: string;
}

function rowToClan(row: Record<string, unknown>): Clan {
  return {
    id: row.id as number,
    name: row.name as string,
    tag: row.tag as string,
    leader_id: row.leader_id as string,
    color: row.color as number,
    role_id: (row.role_id as string) ?? null,
    text_channel_id: (row.text_channel_id as string) ?? null,
    voice_channel_id: (row.voice_channel_id as string) ?? null,
    recruitment_message: (row.recruitment_message as string) ?? null,
    recruitment_active: Boolean(row.recruitment_active),
    created_at: row.created_at as string,
  };
}

function rowToGuildSettings(row: Record<string, unknown>): GuildSettings {
  return {
    guild_id: row.guild_id as string,
    admin_role_id: (row.admin_role_id as string) ?? null,
    clan_category_id: (row.clan_category_id as string) ?? null,
    auto_clan_channels: Boolean(row.auto_clan_channels),
    auto_clan_roles: Boolean(row.auto_clan_roles),
    max_clan_size: row.max_clan_size as number,
    create_cooldown_hours: row.create_cooldown_hours as number,
    leader_role_id: (row.leader_role_id as string) ?? null,
    panel_channel_id: (row.panel_channel_id as string) ?? null,
    panel_message_id: (row.panel_message_id as string) ?? null,
  };
}

function migrateLegacyJson() {
  if (!fs.existsSync(legacyJsonPath)) return;

  interface LegacyStore {
    steam_links: SteamLink[];
    clans: Clan[];
    clan_members: ClanMember[];
    applications: Application[];
    cooldowns: { discord_id: string; action: string; expires_at: string }[];
    panel_message: PanelMessage | null;
    nextClanId: number;
    nextAppId: number;
  }

  const legacy = JSON.parse(fs.readFileSync(legacyJsonPath, "utf-8")) as LegacyStore;
  const guildId = process.env.GUILD_ID ?? "default";

  const insertLink = db.prepare(
    `INSERT OR IGNORE INTO steam_links (discord_id, steam_id, steam_name, linked_at) VALUES (?, ?, ?, ?)`
  );
  for (const link of legacy.steam_links ?? []) {
    insertLink.run(link.discord_id, link.steam_id, link.steam_name, link.linked_at);
  }

  const insertClan = db.prepare(
    `INSERT OR IGNORE INTO clans (id, name, tag, leader_id, color, role_id, text_channel_id, voice_channel_id, recruitment_message, recruitment_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertMember = db.prepare(
    `INSERT OR IGNORE INTO clan_members (clan_id, discord_id, rank, joined_at) VALUES (?, ?, ?, ?)`
  );

  for (const clan of legacy.clans ?? []) {
    insertClan.run(
      clan.id,
      clan.name,
      clan.tag,
      clan.leader_id,
      clan.color ?? 0xcd412b,
      clan.role_id,
      clan.text_channel_id,
      clan.voice_channel_id,
      clan.recruitment_message,
      clan.recruitment_active ? 1 : 0,
      clan.created_at
    );
    for (const member of (legacy.clan_members ?? []).filter((m) => m.clan_id === clan.id)) {
      insertMember.run(member.clan_id, member.discord_id, member.rank ?? "member", member.joined_at);
    }
  }

  const maxClanId = Math.max(0, ...(legacy.clans ?? []).map((c) => c.id));
  if (maxClanId > 0) {
    db.prepare(`INSERT OR REPLACE INTO sqlite_sequence (name, seq) VALUES ('clans', ?)`).run(maxClanId);
  }

  for (const cd of legacy.cooldowns ?? []) {
    db.prepare(`INSERT OR IGNORE INTO cooldowns (discord_id, action, expires_at) VALUES (?, ?, ?)`).run(
      cd.discord_id,
      cd.action,
      cd.expires_at
    );
  }

  const insertApp = db.prepare(
    `INSERT OR IGNORE INTO applications (id, discord_id, steam_id, age, hours, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const app of legacy.applications ?? []) {
    insertApp.run(app.id, app.discord_id, app.steam_id, app.age, app.hours, app.reason, app.status, app.created_at);
  }

  if (legacy.panel_message) {
    db.prepare(`INSERT OR IGNORE INTO guild_settings (guild_id, panel_channel_id, panel_message_id) VALUES (?, ?, ?)`).run(
      guildId,
      legacy.panel_message.channel_id,
      legacy.panel_message.message_id
    );
  }

  const backupPath = legacyJsonPath.replace(".json", `.migrated-${Date.now()}.json`);
  fs.renameSync(legacyJsonPath, backupPath);
  console.log(`Migrated store.json → SQLite (backup: ${path.basename(backupPath)})`);
}

migrateLegacyJson();

function clanWithCount(clan: Clan): Clan & { member_count: number } {
  const count = db.prepare(`SELECT COUNT(*) as c FROM clan_members WHERE clan_id = ?`).get(clan.id) as { c: number };
  return { ...clan, member_count: count.c };
}

export const steamLinks = {
  get(discordId: string): SteamLink | undefined {
    return db.prepare(`SELECT * FROM steam_links WHERE discord_id = ?`).get(discordId) as SteamLink | undefined;
  },
  getBySteam(steamId: string): SteamLink | undefined {
    return db.prepare(`SELECT * FROM steam_links WHERE steam_id = ?`).get(steamId) as SteamLink | undefined;
  },
  set(discordId: string, steamId: string, steamName?: string) {
    db.prepare(`DELETE FROM steam_links WHERE discord_id = ? OR steam_id = ?`).run(discordId, steamId);
    db.prepare(
      `INSERT INTO steam_links (discord_id, steam_id, steam_name, linked_at) VALUES (?, ?, ?, datetime('now'))`
    ).run(discordId, steamId, steamName ?? null);
  },
  remove(discordId: string) {
    db.prepare(`DELETE FROM steam_links WHERE discord_id = ?`).run(discordId);
  },
};

export const clans = {
  getAll(): Clan[] {
    return (db.prepare(`SELECT * FROM clans ORDER BY name COLLATE NOCASE`).all() as Record<string, unknown>[]).map(
      rowToClan
    );
  },

  getById(id: number): Clan | undefined {
    const row = db.prepare(`SELECT * FROM clans WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
    return row ? rowToClan(row) : undefined;
  },

  getByName(name: string): Clan | undefined {
    const row = db
      .prepare(`SELECT * FROM clans WHERE LOWER(name) = LOWER(?)`)
      .get(name) as Record<string, unknown> | undefined;
    return row ? rowToClan(row) : undefined;
  },

  getByTag(tag: string): Clan | undefined {
    const row = db
      .prepare(`SELECT * FROM clans WHERE LOWER(tag) = LOWER(?)`)
      .get(tag) as Record<string, unknown> | undefined;
    return row ? rowToClan(row) : undefined;
  },

  getByMember(discordId: string): (Clan & { member_count: number }) | undefined {
    const row = db
      .prepare(
        `SELECT c.* FROM clans c
         JOIN clan_members m ON m.clan_id = c.id
         WHERE m.discord_id = ?`
      )
      .get(discordId) as Record<string, unknown> | undefined;
    return row ? clanWithCount(rowToClan(row)) : undefined;
  },

  getMemberRank(clanId: number, discordId: string): ClanRank | undefined {
    const row = db
      .prepare(`SELECT rank FROM clan_members WHERE clan_id = ? AND discord_id = ?`)
      .get(clanId, discordId) as { rank: ClanRank } | undefined;
    return row?.rank;
  },

  getMembers(clanId: number): ClanMember[] {
    return db
      .prepare(
        `SELECT * FROM clan_members WHERE clan_id = ? ORDER BY CASE rank WHEN 'leader' THEN 0 WHEN 'officer' THEN 1 ELSE 2 END, joined_at`
      )
      .all(clanId) as ClanMember[];
  },

  getMemberIds(clanId: number): string[] {
    return clans.getMembers(clanId).map((m) => m.discord_id);
  },

  create(name: string, tag: string, leaderId: string, color: number, extras?: Partial<Clan>): Clan {
    const result = db
      .prepare(
        `INSERT INTO clans (name, tag, leader_id, color, role_id, text_channel_id, voice_channel_id, recruitment_message, recruitment_active, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'))`
      )
      .run(
        name,
        tag.toUpperCase(),
        leaderId,
        color,
        extras?.role_id ?? null,
        extras?.text_channel_id ?? null,
        extras?.voice_channel_id ?? null,
        extras?.recruitment_message ?? null
      );
    const clanId = Number(result.lastInsertRowid);
    db.prepare(`INSERT INTO clan_members (clan_id, discord_id, rank, joined_at) VALUES (?, ?, 'leader', datetime('now'))`).run(
      clanId,
      leaderId
    );
    return clans.getById(clanId)!;
  },

  update(clanId: number, patch: Partial<Clan>) {
    const sets: string[] = [];
    const values: unknown[] = [];

    if (patch.name !== undefined) {
      sets.push("name = ?");
      values.push(patch.name);
    }
    if (patch.tag !== undefined) {
      sets.push("tag = ?");
      values.push(patch.tag.toUpperCase());
    }
    if (patch.leader_id !== undefined) {
      sets.push("leader_id = ?");
      values.push(patch.leader_id);
    }
    if (patch.color !== undefined) {
      sets.push("color = ?");
      values.push(patch.color);
    }
    if (patch.role_id !== undefined) {
      sets.push("role_id = ?");
      values.push(patch.role_id);
    }
    if (patch.text_channel_id !== undefined) {
      sets.push("text_channel_id = ?");
      values.push(patch.text_channel_id);
    }
    if (patch.voice_channel_id !== undefined) {
      sets.push("voice_channel_id = ?");
      values.push(patch.voice_channel_id);
    }
    if (patch.recruitment_message !== undefined) {
      sets.push("recruitment_message = ?");
      values.push(patch.recruitment_message);
    }
    if (patch.recruitment_active !== undefined) {
      sets.push("recruitment_active = ?");
      values.push(patch.recruitment_active ? 1 : 0);
    }

    if (sets.length === 0) return;
    values.push(clanId);
    db.prepare(`UPDATE clans SET ${sets.join(", ")} WHERE id = ?`).run(...values);
  },

  addMember(clanId: number, discordId: string, rank: ClanRank = "member") {
    db.prepare(`INSERT INTO clan_members (clan_id, discord_id, rank, joined_at) VALUES (?, ?, ?, datetime('now'))`).run(
      clanId,
      discordId,
      rank
    );
  },

  removeMember(clanId: number, discordId: string) {
    db.prepare(`DELETE FROM clan_members WHERE clan_id = ? AND discord_id = ?`).run(clanId, discordId);
  },

  setMemberRank(clanId: number, discordId: string, rank: ClanRank) {
    db.prepare(`UPDATE clan_members SET rank = ? WHERE clan_id = ? AND discord_id = ?`).run(rank, clanId, discordId);
  },

  transferLeadership(clanId: number, newLeaderId: string) {
    const clan = clans.getById(clanId);
    if (!clan) return;
    const oldLeaderId = clan.leader_id;
    db.prepare(`UPDATE clans SET leader_id = ? WHERE id = ?`).run(newLeaderId, clanId);
    db.prepare(`UPDATE clan_members SET rank = 'member' WHERE clan_id = ? AND discord_id = ?`).run(clanId, oldLeaderId);
    db.prepare(`UPDATE clan_members SET rank = 'leader' WHERE clan_id = ? AND discord_id = ?`).run(clanId, newLeaderId);
  },

  delete(clanId: number) {
    db.prepare(`DELETE FROM clans WHERE id = ?`).run(clanId);
  },

  isLeader(clanId: number, discordId: string): boolean {
    const clan = clans.getById(clanId);
    return clan?.leader_id === discordId;
  },

  isOfficerOrLeader(clanId: number, discordId: string): boolean {
    const rank = clans.getMemberRank(clanId, discordId);
    return rank === "leader" || rank === "officer";
  },

  getRecruiting(): Clan[] {
    return (db.prepare(`SELECT * FROM clans WHERE recruitment_active = 1`).all() as Record<string, unknown>[]).map(
      rowToClan
    );
  },
};

export const applications = {
  create(discordId: string, steamId: string | null, age: number, hours: number, reason: string) {
    db.prepare(
      `INSERT INTO applications (discord_id, steam_id, age, hours, reason, created_at) VALUES (?, ?, ?, ?, ?, datetime('now'))`
    ).run(discordId, steamId, age, hours, reason);
  },
  getPending(discordId: string) {
    return db
      .prepare(`SELECT * FROM applications WHERE discord_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1`)
      .get(discordId) as Application | undefined;
  },
};

export const cooldowns = {
  getRemaining(discordId: string, action: string): number {
    const row = db
      .prepare(`SELECT expires_at FROM cooldowns WHERE discord_id = ? AND action = ?`)
      .get(discordId, action) as { expires_at: string } | undefined;
    if (!row) return 0;
    const remaining = new Date(row.expires_at).getTime() - Date.now();
    if (remaining <= 0) {
      db.prepare(`DELETE FROM cooldowns WHERE discord_id = ? AND action = ?`).run(discordId, action);
      return 0;
    }
    return remaining;
  },

  set(discordId: string, action: string, durationMs: number) {
    db.prepare(`INSERT OR REPLACE INTO cooldowns (discord_id, action, expires_at) VALUES (?, ?, ?)`).run(
      discordId,
      action,
      new Date(Date.now() + durationMs).toISOString()
    );
  },
};

export const panelStore = {
  get(): PanelMessage | null {
    const guildId = process.env.GUILD_ID ?? "default";
    const settings = guildSettings.get(guildId);
    if (!settings.panel_channel_id || !settings.panel_message_id) return null;
    return { channel_id: settings.panel_channel_id, message_id: settings.panel_message_id };
  },
  set(channelId: string, messageId: string) {
    const guildId = process.env.GUILD_ID ?? "default";
    guildSettings.update(guildId, { panel_channel_id: channelId, panel_message_id: messageId });
  },
};

export const guildSettings = {
  get(guildId: string): GuildSettings {
    let row = db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId) as
      | Record<string, unknown>
      | undefined;

    if (!row) {
      db.prepare(`INSERT INTO guild_settings (guild_id) VALUES (?)`).run(guildId);
      row = db.prepare(`SELECT * FROM guild_settings WHERE guild_id = ?`).get(guildId) as Record<string, unknown>;
    }

    return rowToGuildSettings(row);
  },

  update(guildId: string, fields: Partial<Omit<GuildSettings, "guild_id">>) {
    guildSettings.get(guildId);

    const sets: string[] = [];
    const values: unknown[] = [];

    const map: [keyof Omit<GuildSettings, "guild_id">, boolean?][] = [
      ["admin_role_id"],
      ["clan_category_id"],
      ["auto_clan_channels", true],
      ["auto_clan_roles", true],
      ["max_clan_size"],
      ["create_cooldown_hours"],
      ["leader_role_id"],
      ["panel_channel_id"],
      ["panel_message_id"],
    ];

    for (const [key, isBool] of map) {
      if (fields[key] !== undefined) {
        sets.push(`${key} = ?`);
        const val = fields[key];
        values.push(isBool ? (val ? 1 : 0) : val);
      }
    }

    if (sets.length === 0) return;
    sets.push("updated_at = datetime('now')");
    values.push(guildId);
    db.prepare(`UPDATE guild_settings SET ${sets.join(", ")} WHERE guild_id = ?`).run(...values);
  },
};

export { db };
