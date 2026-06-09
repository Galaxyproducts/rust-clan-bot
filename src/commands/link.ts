import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { steamLinks } from "../database/db";
import { successEmbed, errorEmbed } from "../utils/embeds";
import { isValidSteamId, steamIdValidationError } from "../utils/steam";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("link")
  .setDescription("Connect your Steam account to Discord")
  .addSubcommand((sub) =>
    sub
      .setName("set")
      .setDescription("Link your Steam64 ID (17 digits — find it at steamid.io)")
      .addStringOption((opt) =>
        opt
          .setName("steamid")
          .setDescription("Your Steam64 ID, e.g. 76561198012345678")
          .setRequired(true)
      )
  )
  .addSubcommand((sub) => sub.setName("view").setDescription("See which Steam account is linked to you"))
  .addSubcommand((sub) => sub.setName("remove").setDescription("Unlink your Steam account from Discord"));

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();

  if (sub === "set") {
    const steamId = interaction.options.getString("steamid", true).trim();
    const validationError = steamIdValidationError(steamId);

    if (validationError) {
      await interaction.reply({
        embeds: [errorEmbed(validationError)],
        ephemeral: true,
      });
      return;
    }

    if (!isValidSteamId(steamId)) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "That Steam ID doesn't look right. Visit [steamid.io](https://steamid.io), paste your profile, and copy **steamID64**."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const existing = steamLinks.getBySteam(steamId);
    if (existing && existing.discord_id !== interaction.user.id) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "This Steam account is already linked to a different Discord user.\n\n" +
              "If that's your account, log into that Discord account and run `/link remove` first, " +
              "or ask staff for help."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    steamLinks.set(interaction.user.id, steamId);
    const member = interaction.guild?.members.cache.get(interaction.user.id);
    let roleNote = "";
    if (member && config.roles.verified) {
      const added = await member.roles.add(config.roles.verified).catch(() => false);
      roleNote = added !== false ? "\n\nYou've been given the **Verified** role — welcome!" : "";
    }

    await interaction.reply({
      embeds: [
        successEmbed(
          `Steam linked successfully!\n` +
            `**Your Steam64 ID:** \`${steamId}\`${roleNote}\n\n` +
            "**What's next?**\n" +
            "• `/stats` — view your profile\n" +
            "• `/clan create` — start a clan\n" +
            "• `/apply` — apply for whitelist"
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "view") {
    const link = steamLinks.get(interaction.user.id);
    if (!link) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You haven't linked Steam yet.\n\n" +
              "**To link:** `/link set steamid:YOUR_STEAM64_ID`\n" +
              "Find your ID at [steamid.io](https://steamid.io) → copy **steamID64**."
          ),
        ],
        ephemeral: true,
      });
      return;
    }
    await interaction.reply({
      embeds: [
        successEmbed(
          `**Linked Steam64 ID:** \`${link.steam_id}\`\n` +
            `**Linked:** <t:${Math.floor(new Date(link.linked_at).getTime() / 1000)}:R>\n\n` +
            "To unlink, run `/link remove`."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "remove") {
    const link = steamLinks.get(interaction.user.id);
    if (!link) {
      await interaction.reply({
        embeds: [errorEmbed("You don't have a Steam account linked — nothing to remove.")],
        ephemeral: true,
      });
      return;
    }

    steamLinks.remove(interaction.user.id);
    const member = interaction.guild?.members.cache.get(interaction.user.id);
    if (member && config.roles.verified) {
      await member.roles.remove(config.roles.verified).catch(() => {});
    }
    await interaction.reply({
      embeds: [
        successEmbed(
          "Steam account unlinked and Verified role removed (if you had it).\n\n" +
            "You can link again anytime with `/link set`."
        ),
      ],
      ephemeral: true,
    });
  }
}
