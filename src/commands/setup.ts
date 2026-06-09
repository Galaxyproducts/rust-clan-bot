import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  ChannelType,
} from "discord.js";
import { guildSettings } from "../database/db";
import { successEmbed, errorEmbed, rustEmbed } from "../utils/embeds";
import { buildClanPanelEmbed, buildClanPanelRows } from "../utils/panel";
import { isBotAdmin } from "../utils/permissions";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("setup")
  .setDescription("Configure the clan system for this server (admin only)")
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand((sub) =>
    sub.setName("wizard").setDescription("Step-by-step setup guide for clan features")
  )
  .addSubcommand((sub) =>
    sub
      .setName("admin-role")
      .setDescription("Set which role can use /clan admin commands")
      .addRoleOption((opt) => opt.setName("role").setDescription("Clan admin role").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("clan-category")
      .setDescription("Category where private clan channels are created")
      .addChannelOption((opt) =>
        opt
          .setName("category")
          .setDescription("Category channel (omit to clear)")
          .addChannelTypes(ChannelType.GuildCategory)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName("leader-role")
      .setDescription("Role given to clan leaders (overrides .env)")
      .addRoleOption((opt) => opt.setName("role").setDescription("Leader role").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("max-size")
      .setDescription("Maximum members per clan")
      .addIntegerOption((opt) =>
        opt.setName("size").setDescription("2–50").setRequired(true).setMinValue(2).setMaxValue(50)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName("cooldown")
      .setDescription("Hours before a leader can create again after disbanding")
      .addIntegerOption((opt) =>
        opt.setName("hours").setDescription("0 to disable").setRequired(true).setMinValue(0).setMaxValue(168)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName("auto-roles")
      .setDescription("Automatically create a colored role per clan")
      .addBooleanOption((opt) => opt.setName("enabled").setDescription("On or off").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("auto-channels")
      .setDescription("Automatically create clan text + voice channels")
      .addBooleanOption((opt) => opt.setName("enabled").setDescription("On or off").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub.setName("panel").setDescription("Post the persistent clan hub panel in this channel")
  )
  .addSubcommand((sub) => sub.setName("view").setDescription("View current clan configuration"));

async function requireAdmin(interaction: ChatInputCommandInteraction): Promise<boolean> {
  const member = interaction.member;
  if (!member || !("permissions" in member) || !isBotAdmin(member as import("discord.js").GuildMember)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "You need **Administrator**, **Manage Server**, or the configured admin role.\n\n" +
            "Run `/setup wizard` for the full setup guide."
        ),
      ],
      ephemeral: true,
    });
    return false;
  }
  return true;
}

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild) {
    await interaction.reply({ embeds: [errorEmbed("Setup only works in a server.")], ephemeral: true });
    return;
  }

  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  if (sub === "wizard") {
    const embed = rustEmbed("🛠️ Clan Setup Wizard")
      .setDescription(
        "Match a **Codefling-style** clan bot in a few minutes:\n\n" +
          "**1. Discord roles** — create `Clan Admin`, `Clan Leader`, `Verified`\n" +
          "**2. Category** — create a `Clans` category (clan channels live here, separate from general chat)\n" +
          "**3.** `/setup admin-role` — who can run `/clan admin` commands\n" +
          "**4.** `/setup leader-role` — badge for clan creators\n" +
          "**5.** `/setup clan-category` — select your `Clans` category\n" +
          "**6.** `/setup auto-roles enabled:true` + `/setup auto-channels enabled:true`\n" +
          "**7.** `/setup max-size size:8` and `/setup cooldown hours:24`\n" +
          "**8.** `/setup panel` in `#clans` — persistent buttons for create/join/info\n" +
          "**9.** `npm run deploy-commands` then restart the bot\n\n" +
          "**Member commands:** create, invite, promote, demote, info, kick, leave, disband\n" +
          "**Admin commands:** edit, force-disband, force-kick, force-invite"
      );
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  if (sub === "view") {
    const s = guildSettings.get(guildId);
    const embed = rustEmbed("⚙️ Clan Configuration")
      .addFields(
        { name: "Admin role", value: s.admin_role_id ? `<@&${s.admin_role_id}>` : config.roles.admin ? `<@&${config.roles.admin}>` : "Manage Server+", inline: true },
        { name: "Leader role", value: s.leader_role_id ? `<@&${s.leader_role_id}>` : config.roles.clanLeader ? `<@&${config.roles.clanLeader}>` : "Not set", inline: true },
        { name: "Clan category", value: s.clan_category_id ? `<#${s.clan_category_id}>` : config.clanCategoryId ? `<#${config.clanCategoryId}>` : "Not set", inline: true },
        { name: "Auto roles", value: s.auto_clan_roles ? "✅ On" : "❌ Off", inline: true },
        { name: "Auto channels", value: s.auto_clan_channels ? "✅ On" : "❌ Off", inline: true },
        { name: "Max clan size", value: String(s.max_clan_size), inline: true },
        { name: "Create cooldown", value: `${s.create_cooldown_hours}h after disband`, inline: true },
        {
          name: "Clan panel",
          value:
            s.panel_message_id && s.panel_channel_id
              ? `[Open panel](https://discord.com/channels/${guildId}/${s.panel_channel_id}/${s.panel_message_id})`
              : "Not posted — run `/setup panel`",
          inline: false,
        }
      );
    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  if (!(await requireAdmin(interaction))) return;

  if (sub === "admin-role") {
    const role = interaction.options.getRole("role", true);
    guildSettings.update(guildId, { admin_role_id: role.id });
    await interaction.reply({ embeds: [successEmbed(`Clan admin role set to **${role.name}**.`)], ephemeral: true });
    return;
  }

  if (sub === "clan-category") {
    const category = interaction.options.getChannel("category");
    guildSettings.update(guildId, { clan_category_id: category?.id ?? null });
    await interaction.reply({
      embeds: [
        successEmbed(
          category
            ? `Clan channels will be created under **${category.name}**.`
            : "Clan category cleared."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "leader-role") {
    const role = interaction.options.getRole("role", true);
    guildSettings.update(guildId, { leader_role_id: role.id });
    await interaction.reply({ embeds: [successEmbed(`Clan leader role set to **${role.name}**.`)], ephemeral: true });
    return;
  }

  if (sub === "max-size") {
    const size = interaction.options.getInteger("size", true);
    guildSettings.update(guildId, { max_clan_size: size });
    await interaction.reply({ embeds: [successEmbed(`Max clan size set to **${size}**.`)], ephemeral: true });
    return;
  }

  if (sub === "cooldown") {
    const hours = interaction.options.getInteger("hours", true);
    guildSettings.update(guildId, { create_cooldown_hours: hours });
    await interaction.reply({
      embeds: [
        successEmbed(
          hours === 0
            ? "Clan create cooldown **disabled**."
            : `Leaders wait **${hours}h** after disbanding before creating again.`
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "auto-roles") {
    const enabled = interaction.options.getBoolean("enabled", true);
    guildSettings.update(guildId, { auto_clan_roles: enabled });
    await interaction.reply({
      embeds: [successEmbed(`Auto clan roles **${enabled ? "enabled" : "disabled"}**.`)],
      ephemeral: true,
    });
    return;
  }

  if (sub === "auto-channels") {
    const enabled = interaction.options.getBoolean("enabled", true);
    guildSettings.update(guildId, { auto_clan_channels: enabled });
    await interaction.reply({
      embeds: [successEmbed(`Auto clan channels **${enabled ? "enabled" : "disabled"}**.`)],
      ephemeral: true,
    });
    return;
  }

  if (sub === "panel") {
    const channel = interaction.channel;
    if (!channel?.isTextBased() || channel.isDMBased()) {
      await interaction.reply({ embeds: [errorEmbed("Run this in a text channel.")], ephemeral: true });
      return;
    }

    const message = await channel.send({
      embeds: [buildClanPanelEmbed()],
      components: buildClanPanelRows(),
    });

    guildSettings.update(guildId, {
      panel_channel_id: channel.id,
      panel_message_id: message.id,
    });

    await interaction.reply({
      embeds: [successEmbed(`Clan panel posted. [Open panel](${message.url})`)],
      ephemeral: true,
    });
  }
}
