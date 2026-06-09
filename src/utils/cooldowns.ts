import { cooldowns } from "../database/db";
import { config } from "../config";
import { getCreateCooldownHours } from "../services/guildConfig";

export function formatCooldownRemaining(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function getCreateClanCooldown(discordId: string, guildId?: string): number | null {
  const remaining = cooldowns.getRemaining(discordId, "create_clan");
  return remaining > 0 ? remaining : null;
}

export function getCreateCooldownMs(guildId?: string): number {
  const hours = guildId ? getCreateCooldownHours(guildId) : config.clanCreateCooldownHours;
  return hours * 3_600_000;
}

export function setCreateClanCooldown(discordId: string, guildId?: string) {
  const ms = getCreateCooldownMs(guildId);
  if (ms <= 0) return;
  cooldowns.set(discordId, "create_clan", ms);
}
