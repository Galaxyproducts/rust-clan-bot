import { GuildMember, PermissionFlagsBits } from "discord.js";
import { config } from "../config";
import { getGuildConfig } from "../services/guildConfig";

export function isBotAdmin(member: GuildMember): boolean {
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageGuild)) return true;

  const settings = getGuildConfig(member.guild.id);
  if (settings.admin_role_id && member.roles.cache.has(settings.admin_role_id)) return true;
  if (config.roles.admin && member.roles.cache.has(config.roles.admin)) return true;

  return false;
}
