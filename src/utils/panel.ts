import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
} from "discord.js";
import { clans } from "../database/db";
import { colors } from "./embeds";
import { getMaxClanSize } from "../services/guildConfig";

export const PANEL_PREFIX = "clan_panel";

export function buildClanPanelEmbed(): EmbedBuilder {
  const clanCount = clans.getAll().length;
  return new EmbedBuilder()
    .setColor(colors.rust)
    .setTitle("⚔️ Clan Management")
    .setDescription(
      "Create or join a clan, view rosters, and team up for wipe day.\n\n" +
        "**Before you start:** link Steam with `/link set` (required for clans).\n\n" +
        `**${clanCount}** clan(s) on this server · max **${getMaxClanSize()}** members per clan`
    )
    .addFields(
      {
        name: "Create Clan",
        value: "Start your own clan with a custom tag and color.",
        inline: true,
      },
      {
        name: "View Clans",
        value: "See every clan on the server.",
        inline: true,
      },
      {
        name: "Join / Leave",
        value: "Join recruiting clans or leave your current one.",
        inline: true,
      }
    )
    .setFooter({ text: "Buttons stay active — no need to re-run /setup panel" })
    .setTimestamp();
}

export function buildClanPanelRows(): ActionRowBuilder<ButtonBuilder>[] {
  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PANEL_PREFIX}:create`)
      .setLabel("Create Clan")
      .setStyle(ButtonStyle.Success)
      .setEmoji("➕"),
    new ButtonBuilder()
      .setCustomId(`${PANEL_PREFIX}:list`)
      .setLabel("View Clans")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("📋"),
    new ButtonBuilder()
      .setCustomId(`${PANEL_PREFIX}:info`)
      .setLabel("My Clan")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("ℹ️")
  );

  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${PANEL_PREFIX}:join`)
      .setLabel("Join Clan")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("🤝"),
    new ButtonBuilder()
      .setCustomId(`${PANEL_PREFIX}:leave`)
      .setLabel("Leave Clan")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🚪")
  );

  return [row1, row2];
}

export function buildJoinSelectMenu(): ActionRowBuilder<StringSelectMenuBuilder> | null {
  const recruiting = clans.getRecruiting();
  if (recruiting.length === 0) return null;

  const menu = new StringSelectMenuBuilder()
    .setCustomId(`${PANEL_PREFIX}:join_select`)
    .setPlaceholder("Choose a clan to join")
    .addOptions(
      recruiting.slice(0, 25).map((c) => {
        const count = clans.getMembers(c.id).length;
        return {
          label: `[${c.tag}] ${c.name}`.slice(0, 100),
          description: `${count}/${getMaxClanSize()} members`.slice(0, 100),
          value: String(c.id),
        };
      })
    );

  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu);
}

export function buildCreateClanModalCustomId(): string {
  return `${PANEL_PREFIX}:create_modal`;
}
