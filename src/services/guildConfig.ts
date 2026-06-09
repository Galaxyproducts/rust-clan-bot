import { guildSettings, GuildSettings } from "../database/db";
import { config } from "../config";

const defaults: Omit<GuildSettings, "guild_id"> = {
  admin_role_id: config.roles.admin || null,
  leader_role_id: config.roles.clanLeader || null,
  clan_category_id: config.clanCategoryId || null,
  auto_clan_roles: true,
  auto_clan_channels: config.createClanChannels,
  max_clan_size: config.maxClanSize,
  create_cooldown_hours: config.clanCreateCooldownHours,
  panel_channel_id: null,
  panel_message_id: null,
};

export function getGuildConfig(guildId: string): GuildSettings {
  const stored = guildSettings.get(guildId);
  return { ...defaults, ...stored, guild_id: guildId };
}

export function getMaxClanSize(guildId?: string): number {
  if (!guildId) return config.maxClanSize;
  return getGuildConfig(guildId).max_clan_size;
}

export function getCreateCooldownHours(guildId: string): number {
  return getGuildConfig(guildId).create_cooldown_hours;
}

export function getLeaderRoleId(guildId: string): string | null {
  return getGuildConfig(guildId).leader_role_id;
}
