import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { getNextWipeDate, formatTimeUntil } from "../services/rustServer";
import { rustEmbed } from "../utils/embeds";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("wipe")
  .setDescription("See when the next map wipe happens and how long until then");

export async function execute(interaction: ChatInputCommandInteraction) {
  const nextWipe = getNextWipeDate();

  const embed = rustEmbed("🗓️ Wipe Schedule")
    .setDescription("Map wipes reset the world — plan your raids and farming around these times!")
    .addFields(
      { name: "Wipe Day", value: config.server.wipeDay, inline: true },
      { name: "Wipe Time", value: config.server.wipeTime, inline: true },
      { name: "Next Wipe", value: `<t:${Math.floor(nextWipe.getTime() / 1000)}:F>`, inline: false },
      { name: "Countdown", value: `**${formatTimeUntil(nextWipe)}** remaining`, inline: false },
      { name: "Tip", value: "Run `/connect` when the wipe finishes to join the fresh map.", inline: false }
    );

  await interaction.reply({ embeds: [embed] });
}
