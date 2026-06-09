import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { steamLinks, clans } from "../database/db";
import { rustEmbed, errorEmbed } from "../utils/embeds";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("stats")
  .setDescription("View a player's linked Steam account and clan info")
  .addUserOption((opt) =>
    opt.setName("user").setDescription("Whose stats to view (leave empty for your own)")
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user") ?? interaction.user;
  const link = steamLinks.get(target.id);

  if (!link) {
    const isSelf = target.id === interaction.user.id;
    await interaction.reply({
      embeds: [
        errorEmbed(
          isSelf
            ? "You haven't linked Steam yet.\n\nRun `/link set steamid:YOUR_STEAM64_ID` — find your ID at [steamid.io](https://steamid.io)."
            : `<@${target.id}> hasn't linked Steam yet. They need to run \`/link set\` first.`
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const embed = rustEmbed(`📊 Player Profile — ${target.username}`)
    .addFields(
      { name: "Discord", value: `<@${target.id}>`, inline: true },
      { name: "Steam64 ID", value: `\`${link.steam_id}\``, inline: true },
      { name: "Linked", value: `<t:${Math.floor(new Date(link.linked_at).getTime() / 1000)}:R>`, inline: true }
    );

  if (config.server.battlemetricsId) {
    embed.addFields({
      name: "BattleMetrics",
      value: `[View play history](https://www.battlemetrics.com/players?filter%5Bsearch%5D=${link.steam_id})`,
      inline: false,
    });
  }

  const clan = clans.getByMember(target.id);
  if (clan) {
    embed.addFields({ name: "Clan", value: `**${clan.name}** [${clan.tag}]`, inline: true });
  } else {
    embed.addFields({
      name: "Clan",
      value: isSelf(target.id, interaction.user.id)
        ? "Not in a clan — `/clan create` or ask for an invite"
        : "Not in a clan",
      inline: true,
    });
  }

  await interaction.reply({ embeds: [embed] });
}

function isSelf(targetId: string, userId: string): boolean {
  return targetId === userId;
}
