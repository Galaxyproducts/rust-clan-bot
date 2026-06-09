import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { applications, steamLinks } from "../database/db";
import { successEmbed, errorEmbed, rustEmbed } from "../utils/embeds";

export const data = new SlashCommandBuilder()
  .setName("apply")
  .setDescription("Submit a whitelist application for server access")
  .addIntegerOption((opt) =>
    opt.setName("age").setDescription("Your age (must be 13+)").setRequired(true).setMinValue(13).setMaxValue(99)
  )
  .addIntegerOption((opt) =>
    opt.setName("hours").setDescription("How many hours you've played Rust").setRequired(true).setMinValue(0)
  )
  .addStringOption((opt) =>
    opt
      .setName("reason")
      .setDescription("Why do you want to join? Tell us a bit about yourself.")
      .setRequired(true)
      .setMaxLength(500)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const age = interaction.options.getInteger("age", true);
  const hours = interaction.options.getInteger("hours", true);
  const reason = interaction.options.getString("reason", true);
  const link = steamLinks.get(interaction.user.id);

  if (applications.getPending(interaction.user.id)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "You already have a **pending** application.\n\n" +
            "Staff will review it soon — you'll be notified in Discord. " +
            "Please don't submit duplicate applications."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (!link) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Please link your Steam account before applying.\n\n" +
            "**Step 1:** Get your Steam64 ID from [steamid.io](https://steamid.io)\n" +
            "**Step 2:** Run `/link set steamid:YOUR_ID`\n" +
            "**Step 3:** Run `/apply` again"
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  applications.create(interaction.user.id, link.steam_id, age, hours, reason);

  const embed = rustEmbed("📋 New Whitelist Application")
    .addFields(
      { name: "User", value: `<@${interaction.user.id}>`, inline: true },
      { name: "Steam", value: `\`${link.steam_id}\``, inline: true },
      { name: "Age", value: String(age), inline: true },
      { name: "Rust Hours", value: String(hours), inline: true },
      { name: "Reason", value: reason, inline: false }
    );

  await interaction.reply({
    embeds: [
      successEmbed(
        "Application submitted — thank you!\n\n" +
          "Staff will review it and get back to you in Discord. " +
          "While you wait, check `/server` to see if we're online."
      ),
    ],
    ephemeral: true,
  });

  const staffChannel = interaction.guild?.channels.cache.find(
    (c) => c.name === "applications" || c.name === "staff-apps"
  );
  if (staffChannel?.isTextBased()) {
    await staffChannel.send({ embeds: [embed] });
  }
}
