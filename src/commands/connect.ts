import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { rustEmbed } from "../utils/embeds";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("connect")
  .setDescription("Get the connect command to paste into Rust's F1 console");

export async function execute(interaction: ChatInputCommandInteraction) {
  const embed = rustEmbed("🔗 How to Connect")
    .setDescription(
      "**In Rust**, press **F1** to open the console, then paste this:\n\n" +
        `\`\`\`\n${config.server.connectString}\n\`\`\`\n` +
        "Press Enter and you'll connect directly to our server."
    )
    .addFields(
      { name: "Server IP", value: config.server.ip, inline: true },
      { name: "Port", value: String(config.server.port), inline: true },
      { name: "Check status first?", value: "Run `/server` to see if we're online.", inline: false }
    );

  await interaction.reply({ embeds: [embed] });
}
