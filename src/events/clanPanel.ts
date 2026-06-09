import {
  ButtonInteraction,
  ModalSubmitInteraction,
  StringSelectMenuInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
} from "discord.js";
import { clans, steamLinks } from "../database/db";
import { successEmbed, errorEmbed } from "../utils/embeds";
import { getMaxClanSize } from "../services/guildConfig";
import { PANEL_PREFIX, buildCreateClanModalCustomId, buildJoinSelectMenu } from "../utils/panel";
import { parseHexColor } from "../utils/colors";
import { getCreateClanCooldown, formatCooldownRemaining } from "../utils/cooldowns";
import {
  buildClanInfoEmbed,
  buildClanListEmbed,
  alreadyInClanError,
  steamLinkError,
  tryJoinClan,
  finalizeClanCreation,
  removeClanRole,
} from "../services/clanService";

export async function handleClanPanelButton(interaction: ButtonInteraction) {
  const action = interaction.customId.split(":")[1];

  if (action === "create") {
    if (!steamLinks.get(interaction.user.id)) {
      await interaction.reply({ embeds: [steamLinkError()], ephemeral: true });
      return;
    }
    if (clans.getByMember(interaction.user.id)) {
      await interaction.reply({ embeds: [alreadyInClanError()], ephemeral: true });
      return;
    }
    const cooldown = getCreateClanCooldown(interaction.user.id, interaction.guildId ?? undefined);
    if (cooldown) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `You're on cooldown after disbanding a clan.\n\n` +
              `Try again in **${formatCooldownRemaining(cooldown)}**.\n` +
              "Admins can change this with `/setup cooldown`."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const modal = new ModalBuilder()
      .setCustomId(buildCreateClanModalCustomId())
      .setTitle("Create Your Clan")
      .addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("clan_name")
            .setLabel("Clan Name")
            .setPlaceholder("e.g. Rust Raiders")
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(32)
        ),
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("clan_tag")
            .setLabel("Clan Tag (2–5 characters)")
            .setPlaceholder("e.g. RR")
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMinLength(2)
            .setMaxLength(5)
        ),
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId("clan_color")
            .setLabel("Role Color (hex, e.g. CD412B)")
            .setPlaceholder("CD412B")
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(7)
        )
      );

    await interaction.showModal(modal);
    return;
  }

  if (action === "list") {
    await interaction.reply({
      embeds: [buildClanListEmbed(interaction.guildId ?? undefined)],
      ephemeral: true,
    });
    return;
  }

  if (action === "info") {
    const clan = clans.getByMember(interaction.user.id);
    if (!clan) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You're not in a clan yet.\n\n" +
              "• **Create Clan** button above\n" +
              "• **Join Clan** if a clan is recruiting\n" +
              "• Ask a leader to `/clan invite` you"
          ),
        ],
        ephemeral: true,
      });
      return;
    }
    await interaction.reply({
      embeds: [buildClanInfoEmbed(clan, interaction.guildId ?? undefined)],
      ephemeral: true,
    });
    return;
  }

  if (action === "join") {
    const selectRow = buildJoinSelectMenu();
    if (!selectRow) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "No clans are recruiting right now.\n\n" +
              "Ask a clan leader to run `/clan recruit` or invite you with `/clan invite user:@you`."
          ),
        ],
        ephemeral: true,
      });
      return;
    }
    await interaction.reply({
      content: "Select a clan below to join (requires linked Steam):",
      components: [selectRow],
      ephemeral: true,
    });
    return;
  }

  if (action === "leave") {
    const clan = clans.getByMember(interaction.user.id);
    if (!clan) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You're not in a clan.\n\n" +
              "Use **Join Clan** or ask a leader to invite you."
          ),
        ],
        ephemeral: true,
      });
      return;
    }
    if (clans.isLeader(clan.id, interaction.user.id)) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "Leaders can't leave — you own the clan.\n\n" +
              "• Transfer leadership: `/clan transfer user:@member`\n" +
              "• Delete the clan: `/clan disband`"
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const member = interaction.guild?.members.cache.get(interaction.user.id);
    if (member) await removeClanRole(member, clan);
    clans.removeMember(clan.id, interaction.user.id);

    await interaction.reply({
      embeds: [
        successEmbed(
          `You left **${clan.name}** [${clan.tag}].\n\n` +
            "Join another clan when one is recruiting or a leader invites you."
        ),
      ],
      ephemeral: true,
    });
  }
}

export async function handleClanPanelModal(interaction: ModalSubmitInteraction) {
  if (interaction.customId !== buildCreateClanModalCustomId()) return;

  const name = interaction.fields.getTextInputValue("clan_name").trim();
  const tag = interaction.fields.getTextInputValue("clan_tag").trim().toUpperCase();
  const colorInput = interaction.fields.getTextInputValue("clan_color").trim();
  const color = parseHexColor(colorInput);

  if (!steamLinks.get(interaction.user.id)) {
    await interaction.reply({ embeds: [steamLinkError()], ephemeral: true });
    return;
  }

  if (clans.getByMember(interaction.user.id)) {
    await interaction.reply({ embeds: [alreadyInClanError()], ephemeral: true });
    return;
  }

  if (!color) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Invalid color. Use a 6-character hex code like `CD412B` or `#CD412B`.\n\n" +
            "Pick a color at [htmlcolorcodes.com](https://htmlcolorcodes.com/) and paste the hex value."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (clans.getByName(name) || clans.getByTag(tag)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "That clan **name** or **tag** is already taken. Try a different combination.\n\n" +
            "**Tip:** Tags are 2–5 characters shown in brackets, e.g. `[RR]`."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const cooldown = getCreateClanCooldown(interaction.user.id, interaction.guildId ?? undefined);
  if (cooldown) {
    await interaction.reply({
      embeds: [
        errorEmbed(`You're on create cooldown. Try again in **${formatCooldownRemaining(cooldown)}**.`),
      ],
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  const guild = interaction.guild;
  const member = interaction.member;
  if (!guild || !member || !("id" in member)) {
    await interaction.editReply({ embeds: [errorEmbed("This only works in a server.")] });
    return;
  }

  const guildMember = await guild.members.fetch(member.id).catch(() => null);
  if (!guildMember) {
    await interaction.editReply({ embeds: [errorEmbed("Could not find your server membership.")] });
    return;
  }

  const clan = await finalizeClanCreation(guild, guildMember, name, tag, color);

  await interaction.editReply({
    embeds: [
      successEmbed(
        `Clan **${clan.name}** [${clan.tag}] created — you're the leader!\n\n` +
          "**Next steps:**\n" +
          "1. Teammates link Steam with `/link set`\n" +
          "2. Invite them: `/clan invite user:@name`\n" +
          "3. Post recruitment: `/clan recruit`\n\n" +
            `Max size: **${interaction.guildId ? getMaxClanSize(interaction.guildId) : 8}** members.`
      ),
    ],
  });
}

export async function handleClanPanelSelect(interaction: StringSelectMenuInteraction) {
  if (!interaction.customId.startsWith(`${PANEL_PREFIX}:join_select`)) return;

  const clanId = parseInt(interaction.values[0], 10);
  const guild = interaction.guild;
  if (!guild) return;

  const result = await tryJoinClan(guild, interaction.user.id, clanId);
  if (!result.ok) {
    await interaction.reply({ embeds: [result.embed], ephemeral: true });
    return;
  }

  await interaction.reply({
    embeds: [
      successEmbed(
        `Welcome to **${result.clan.name}** [${result.clan.tag}]!\n\n` +
          `Check your roster with **My Clan** on the panel or \`/clan info\`.`
      ),
    ],
    ephemeral: true,
  });
}

export async function handleRecruitButton(interaction: ButtonInteraction) {
  const clanId = parseInt(interaction.customId.split(":")[2] ?? "", 10);
  const guild = interaction.guild;
  if (!guild || !clanId) return;

  const result = await tryJoinClan(guild, interaction.user.id, clanId);
  if (!result.ok) {
    await interaction.reply({ embeds: [result.embed], ephemeral: true });
    return;
  }

  await interaction.reply({
    embeds: [
      successEmbed(
        `You joined **${result.clan.name}** [${result.clan.tag}] via recruitment!\n\n` +
          "Say hi in your clan channels or run `/clan info`."
      ),
    ],
    ephemeral: true,
  });
}
