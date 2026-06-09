import {
  Guild,
  GuildMember,
  ChannelType,
  PermissionFlagsBits,
  TextChannel,
  EmbedBuilder,
} from "discord.js";
import { Clan, clans, steamLinks } from "../database/db";
import { config } from "../config";
import { colors, successEmbed, errorEmbed, rustEmbed } from "../utils/embeds";
import { colorToHex } from "../utils/colors";
import { setCreateClanCooldown } from "../utils/cooldowns";
import { getGuildConfig, getMaxClanSize, getLeaderRoleId } from "./guildConfig";

export async function createClanDiscordResources(
  guild: Guild,
  clan: Clan
): Promise<{ roleId: string | null; textChannelId: string | null; voiceChannelId: string | null }> {
  let roleId: string | null = null;
  let textChannelId: string | null = null;
  let voiceChannelId: string | null = null;

  const settings = getGuildConfig(guild.id);

  if (settings.auto_clan_roles) {
    const role = await guild.roles
      .create({
        name: `[${clan.tag}] ${clan.name}`,
        color: clan.color,
        reason: `Clan role for ${clan.name}`,
      })
      .catch(() => null);

    if (role) roleId = role.id;
  }

  const categoryId = settings.clan_category_id ?? config.clanCategoryId;
  if (settings.auto_clan_channels && categoryId && roleId) {
    const overwrites = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: roleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
    ];

    const text = await guild.channels
      .create({
        name: `${clan.tag.toLowerCase()}-chat`,
        type: ChannelType.GuildText,
        parent: categoryId,
        permissionOverwrites: overwrites,
        reason: `Clan text channel for ${clan.name}`,
      })
      .catch(() => null);

    const voice = await guild.channels
      .create({
        name: `${clan.tag.toLowerCase()}-vc`,
        type: ChannelType.GuildVoice,
        parent: categoryId,
        permissionOverwrites: overwrites,
        reason: `Clan voice channel for ${clan.name}`,
      })
      .catch(() => null);

    if (text) textChannelId = text.id;
    if (voice) voiceChannelId = voice.id;
  }

  return { roleId, textChannelId, voiceChannelId };
}

export async function assignClanRole(member: GuildMember, clan: Clan) {
  if (clan.role_id) {
    await member.roles.add(clan.role_id).catch(() => {});
  }
  const leaderRoleId = member.guild ? getLeaderRoleId(member.guild.id) : config.roles.clanLeader;
  if (leaderRoleId && clans.isLeader(clan.id, member.id)) {
    await member.roles.add(leaderRoleId).catch(() => {});
  }
}

export async function removeClanRole(member: GuildMember, clan: Clan) {
  if (clan.role_id) {
    await member.roles.remove(clan.role_id).catch(() => {});
  }
  const leaderRoleId = member.guild ? getLeaderRoleId(member.guild.id) : config.roles.clanLeader;
  if (leaderRoleId && clans.isLeader(clan.id, member.id)) {
    await member.roles.remove(leaderRoleId).catch(() => {});
  }
}

export async function deleteClanDiscordResources(guild: Guild, clan: Clan) {
  if (clan.text_channel_id) {
    await guild.channels.delete(clan.text_channel_id).catch(() => {});
  }
  if (clan.voice_channel_id) {
    await guild.channels.delete(clan.voice_channel_id).catch(() => {});
  }
  if (clan.role_id) {
    await guild.roles.delete(clan.role_id).catch(() => {});
  }
}

export async function disbandClan(guild: Guild, clan: Clan) {
  const memberIds = clans.getMemberIds(clan.id);
  for (const id of memberIds) {
    const member = guild.members.cache.get(id);
    if (member) await removeClanRole(member, clan);
  }
  await deleteClanDiscordResources(guild, clan);
  clans.delete(clan.id);
  setCreateClanCooldown(clan.leader_id, guild.id);
}

export function buildClanInfoEmbed(clan: Clan, guildId?: string): EmbedBuilder {
  const maxSize = guildId ? getMaxClanSize(guildId) : config.maxClanSize;
  const members = clans.getMembers(clan.id);
  const roster = members
    .map((m) => {
      const icon = m.rank === "leader" ? "👑" : m.rank === "officer" ? "⭐" : "•";
      return `${icon} <@${m.discord_id}>`;
    })
    .join("\n");

  return rustEmbed(`⚔️ ${clan.name} [${clan.tag}]`, clan.recruitment_message ?? undefined)
    .setColor(clan.color as typeof colors.rust)
    .addFields(
      { name: "Leader", value: `<@${clan.leader_id}>`, inline: true },
      { name: "Members", value: `${members.length}/${maxSize}`, inline: true },
      { name: "Color", value: colorToHex(clan.color), inline: true },
      { name: "Roster", value: roster || "No members", inline: false }
    );
}

export function buildClanListEmbed(guildId?: string): EmbedBuilder {
  const maxSize = guildId ? getMaxClanSize(guildId) : config.maxClanSize;
  const all = clans.getAll();
  if (all.length === 0) {
    return rustEmbed("📋 All Clans", "No clans have been created yet.\n\nBe the first — use **Create Clan** on the panel or run `/clan create`.");
  }

  const lines = all
    .map((c) => {
      const count = clans.getMembers(c.id).length;
      const recruiting = c.recruitment_active ? " 📢" : "";
      return `**[${c.tag}]** ${c.name} — ${count}/${maxSize} members${recruiting}`;
    })
    .join("\n");

  return rustEmbed("📋 All Clans", lines).addFields({
    name: "Legend",
    value: "📢 = actively recruiting (use **Join Clan** on the panel)",
    inline: false,
  });
}

export function steamLinkError(): EmbedBuilder {
  return errorEmbed(
    "You need to link Steam before using clans.\n\n" +
      "**Step 1:** Find your Steam64 ID at [steamid.io](https://steamid.io)\n" +
      "**Step 2:** Run `/link set steamid:YOUR_ID`\n" +
      "**Step 3:** Try again"
  );
}

export function alreadyInClanError(): EmbedBuilder {
  return errorEmbed(
    "You're already in a clan.\n\n" +
      "• View it: `/clan info` or **My Clan** on the panel\n" +
      "• Leave it: `/clan leave` or **Leave Clan** (members only)\n" +
      "• Disband: `/clan disband` (leaders only)"
  );
}

export async function tryJoinClan(
  guild: Guild,
  userId: string,
  clanId: number
): Promise<{ ok: true; clan: Clan } | { ok: false; embed: EmbedBuilder }> {
  if (!steamLinks.get(userId)) {
    return { ok: false, embed: steamLinkError() };
  }

  if (clans.getByMember(userId)) {
    return { ok: false, embed: alreadyInClanError() };
  }

  const clan = clans.getById(clanId);
  if (!clan) {
    return { ok: false, embed: errorEmbed("That clan no longer exists.") };
  }

  if (!clan.recruitment_active) {
    return {
      ok: false,
      embed: errorEmbed(
        `**${clan.name}** [${clan.tag}] isn't recruiting right now.\n\n` +
          "Ask the leader to invite you with `/clan invite` or post recruitment with `/clan recruit`."
      ),
    };
  }

  const maxSize = getMaxClanSize(guild.id);
  const memberCount = clans.getMembers(clan.id).length;
  if (memberCount >= maxSize) {
    return {
      ok: false,
      embed: errorEmbed(`**${clan.name}** is full (${maxSize}/${maxSize}). Try another clan.`),
    };
  }

  clans.addMember(clan.id, userId);
  const member = guild.members.cache.get(userId);
  if (member) await assignClanRole(member, clan);

  return { ok: true, clan };
}

export async function updateClanDiscordAppearance(guild: Guild, clan: Clan): Promise<void> {
  if (!clan.role_id) return;
  const role = guild.roles.cache.get(clan.role_id);
  if (!role) return;
  await role
    .edit({
      name: `[${clan.tag}] ${clan.name}`,
      color: clan.color,
      reason: "Clan updated by admin",
    })
    .catch(() => {});
}

export async function finalizeClanCreation(
  guild: Guild,
  leader: GuildMember,
  name: string,
  tag: string,
  color: number
): Promise<Clan> {
  const clan = clans.create(name, tag, leader.id, color);
  const resources = await createClanDiscordResources(guild, clan);
  clans.update(clan.id, {
    role_id: resources.roleId,
    text_channel_id: resources.textChannelId,
    voice_channel_id: resources.voiceChannelId,
  });
  const updated = clans.getById(clan.id)!;
  await assignClanRole(leader, updated);
  return updated;
}
