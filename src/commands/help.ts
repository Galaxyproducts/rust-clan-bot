import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { rustEmbed } from "../utils/embeds";

export const data = new SlashCommandBuilder()
  .setName("help")
  .setDescription("See all commands, grouped by topic, with examples");

export async function execute(interaction: ChatInputCommandInteraction) {
  const embed = rustEmbed("🤖 Rust Clan Bot — Command Guide")
    .setDescription(
      "Here’s everything this bot can do. Slash commands only work **in this server**.\n" +
        "Tip: start typing `/` in any channel to see the full list."
    )
    .addFields(
      {
        name: "🎮 Server info",
        value:
          "`/server` — Is the Rust server online? How many players?\n" +
          "`/wipe` — When is the next wipe?\n" +
          "`/connect` — Copy-paste connect string for F1 console\n\n" +
          "**Example:** `/server`",
        inline: false,
      },
      {
        name: "🔗 Your account",
        value:
          "`/link set <steamid>` — Link Steam & get Verified role\n" +
          "`/link view` — See your linked Steam ID\n" +
          "`/link remove` — Unlink Steam\n" +
          "`/stats [user]` — View linked account info\n\n" +
          "**Example:** `/link set steamid:76561198012345678`",
        inline: false,
      },
      {
        name: "⚔️ Clans",
        value:
          "`/clan create` · `/clan invite` · `/clan kick` · `/clan promote` · `/clan demote`\n" +
          "`/clan transfer` · `/clan leave` · `/clan info` · `/clan list` · `/clan recruit`\n" +
          "`/clan disband`\n" +
          "`/clan admin edit` · `force-disband` · `force-kick` · `force-invite` · `list`\n\n" +
          "**Example:** `/clan create name:Rust Raiders tag:RR color:CD412B`\n" +
          "Or use the **clan panel** buttons after an admin runs `/setup panel`.",
        inline: false,
      },
      {
        name: "🎫 Support & whitelist",
        value:
          "`/ticket <reason>` — Open a private support channel\n" +
          "`/apply <age> <hours> <reason>` — Submit a whitelist application\n\n" +
          "**Examples:**\n" +
          "`/ticket reason:General Support`\n" +
          "`/apply age:21 hours:500 reason:Looking for a chill group`",
        inline: false,
      },
      {
        name: "🛠️ Admin setup",
        value:
          "`/setup wizard` — Step-by-step clan system setup guide\n" +
          "`/setup panel` — Post the clan button panel in this channel\n" +
          "`/setup view` — See current clan configuration\n" +
          "`/setup admin-role` · `/setup leader-role` · `/setup clan-category`\n" +
          "`/setup auto-roles` · `/setup auto-channels` · `/setup max-size` · `/setup cooldown`",
        inline: false,
      },
      {
        name: "🚀 New here?",
        value:
          "1. Run `/link set` with your Steam64 ID ([steamid.io](https://steamid.io))\n" +
          "2. Run `/server` to check if we're online\n" +
          "3. Run `/apply` if you need whitelist access\n" +
          "4. Run `/clan create` or use the clan panel buttons",
        inline: false,
      }
    );

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
