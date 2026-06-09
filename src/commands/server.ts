import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { queryRustServer } from "../services/rustServer";
import { rustEmbed } from "../utils/embeds";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("server")
  .setDescription("Check if the Rust server is online and see player count");

export async function execute(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply();

  const status = await queryRustServer();

  const embed = rustEmbed(`🎮 ${config.server.name}`);

  if (status.online) {
    embed
      .setColor(0x57f287)
      .setDescription("The server is **online** — hop in and play!")
      .addFields(
        { name: "Status", value: "🟢 Online", inline: true },
        { name: "Players", value: `${status.players}/${status.maxPlayers}`, inline: true },
        { name: "Ping", value: status.ping ? `${status.ping}ms` : "N/A", inline: true },
        { name: "Map", value: status.map ?? config.server.map, inline: true },
        { name: "How to join", value: `Run \`/connect\` or paste in F1:\n\`${config.server.connectString}\``, inline: false }
      );
  } else {
    embed
      .setColor(0xed4245)
      .setDescription(
        "The server looks **offline** right now. It may be restarting, wiping, or updating.\n\n" +
          "Try again in a few minutes, or ask staff in a support ticket."
      )
      .addFields(
        { name: "Status", value: "🔴 Offline", inline: true },
        { name: "Connect (when back up)", value: `\`${config.server.connectString}\``, inline: false }
      );
  }

  if (config.server.battlemetricsId) {
    embed.setURL(`https://www.battlemetrics.com/servers/rust/${config.server.battlemetricsId}`);
  }

  await interaction.editReply({ embeds: [embed] });
}
