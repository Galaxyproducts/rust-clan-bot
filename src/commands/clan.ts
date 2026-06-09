import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { clans, steamLinks } from "../database/db";
import { config } from "../config";
import { successEmbed, errorEmbed } from "../utils/embeds";
import { parseHexColor } from "../utils/colors";
import { getMaxClanSize, getLeaderRoleId } from "../services/guildConfig";
import { getCreateClanCooldown, formatCooldownRemaining } from "../utils/cooldowns";
import { isBotAdmin } from "../utils/permissions";
import {
  buildClanInfoEmbed,
  buildClanListEmbed,
  finalizeClanCreation,
  disbandClan,
  assignClanRole,
  removeClanRole,
  steamLinkError,
  alreadyInClanError,
  updateClanDiscordAppearance,
} from "../services/clanService";

export const data = new SlashCommandBuilder()
  .setName("clan")
  .setDescription("Create and manage your Rust clan")
  .addSubcommand((sub) =>
    sub
      .setName("create")
      .setDescription("Create a new clan (you become the leader)")
      .addStringOption((opt) =>
        opt.setName("name").setDescription("Full clan name, e.g. Rust Raiders").setRequired(true)
      )
      .addStringOption((opt) =>
        opt
          .setName("tag")
          .setDescription("Short tag, 2–5 letters, e.g. RR")
          .setRequired(true)
          .setMaxLength(5)
          .setMinLength(2)
      )
      .addStringOption((opt) =>
        opt.setName("color").setDescription("Hex color for clan role, e.g. CD412B").setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName("invite")
      .setDescription("Add a Discord member to your clan (leader/officer)")
      .addUserOption((opt) => opt.setName("user").setDescription("The person to invite").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("kick")
      .setDescription("Remove a member from your clan (leader only)")
      .addUserOption((opt) => opt.setName("user").setDescription("The member to remove").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("promote")
      .setDescription("Promote a member to officer (leader only)")
      .addUserOption((opt) => opt.setName("user").setDescription("Member to promote").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("demote")
      .setDescription("Demote an officer back to member (leader only)")
      .addUserOption((opt) => opt.setName("user").setDescription("Officer to demote").setRequired(true))
  )
  .addSubcommand((sub) =>
    sub
      .setName("transfer")
      .setDescription("Transfer clan leadership to another member (leader only)")
      .addUserOption((opt) => opt.setName("user").setDescription("New leader").setRequired(true))
  )
  .addSubcommand((sub) => sub.setName("leave").setDescription("Leave your current clan (not available to leaders)"))
  .addSubcommand((sub) => sub.setName("info").setDescription("View your clan name, tag, and member list"))
  .addSubcommand((sub) => sub.setName("list").setDescription("View all clans on this server"))
  .addSubcommand((sub) =>
    sub
      .setName("recruit")
      .setDescription("Post a recruitment embed in this channel (leader only)")
      .addStringOption((opt) =>
        opt.setName("message").setDescription("Optional pitch for recruits").setRequired(false)
      )
  )
  .addSubcommand((sub) => sub.setName("disband").setDescription("Permanently delete your clan (leader only)"))
  .addSubcommandGroup((group) =>
    group
      .setName("admin")
      .setDescription("Admin clan management")
      .addSubcommand((sub) =>
        sub
          .setName("list")
          .setDescription("List all clans with leader info (admin)")
      )
      .addSubcommand((sub) =>
        sub
          .setName("delete")
          .setDescription("Force-delete a clan by name or tag (admin)")
          .addStringOption((opt) =>
            opt.setName("clan").setDescription("Clan name or tag").setRequired(true)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("edit")
          .setDescription("Edit a clan's name, tag, or color (admin)")
          .addStringOption((opt) =>
            opt.setName("clan").setDescription("Clan name or tag").setRequired(true)
          )
          .addStringOption((opt) => opt.setName("name").setDescription("New clan name"))
          .addStringOption((opt) => opt.setName("tag").setDescription("New clan tag"))
          .addStringOption((opt) => opt.setName("color").setDescription("New hex color, e.g. CD412B"))
      )
      .addSubcommand((sub) =>
        sub
          .setName("force-disband")
          .setDescription("Force-disband a clan by name or tag (admin)")
          .addStringOption((opt) =>
            opt.setName("clan").setDescription("Clan name or tag").setRequired(true)
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName("force-kick")
          .setDescription("Force-remove a member from their clan (admin)")
          .addUserOption((opt) => opt.setName("user").setDescription("Member to remove").setRequired(true))
      )
      .addSubcommand((sub) =>
        sub
          .setName("force-invite")
          .setDescription("Force-add a user to a clan (admin)")
          .addStringOption((opt) =>
            opt.setName("clan").setDescription("Clan name or tag").setRequired(true)
          )
          .addUserOption((opt) => opt.setName("user").setDescription("User to add").setRequired(true))
      )
  );

async function requireLeaderOrOfficer(interaction: ChatInputCommandInteraction) {
  const clan = clans.getByMember(interaction.user.id);
  if (!clan || !clans.isOfficerOrLeader(clan.id, interaction.user.id)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Only **clan leaders and officers** can do that.\n\n" +
            "Not in a clan? Run `/clan create` or use the clan panel."
        ),
      ],
      ephemeral: true,
    });
    return null;
  }
  return clan;
}

async function requireLeader(interaction: ChatInputCommandInteraction) {
  const clan = clans.getByMember(interaction.user.id);
  if (!clan || !clans.isLeader(clan.id, interaction.user.id)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Only the **clan leader** can do that.\n\n" +
            "Check who leads with `/clan info`."
        ),
      ],
      ephemeral: true,
    });
    return null;
  }
  return clan;
}

function findClanByQuery(query: string) {
  return clans.getByName(query) ?? clans.getByTag(query);
}

export async function execute(interaction: ChatInputCommandInteraction) {
  const sub = interaction.options.getSubcommand();
  const group = interaction.options.getSubcommandGroup(false);

  if (group === "admin") {
    await handleAdmin(interaction, sub);
    return;
  }

  if (sub === "create") {
    const name = interaction.options.getString("name", true).trim();
    const tag = interaction.options.getString("tag", true).trim().toUpperCase();
    const colorInput = interaction.options.getString("color")?.trim() ?? "CD412B";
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
            "Invalid color. Use hex like `CD412B`.\n\n" +
              "**Example:** `/clan create name:Rust Raiders tag:RR color:E74C3C`"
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
            "That clan **name** or **tag** is already taken. Try a different combination."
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
          errorEmbed(
            `You're on create cooldown. Try again in **${formatCooldownRemaining(cooldown)}**.`
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply();

    const guild = interaction.guild;
    const member = interaction.guild?.members.cache.get(interaction.user.id);
    if (!guild || !member) {
      await interaction.editReply({ embeds: [errorEmbed("This command only works in a server.")] });
      return;
    }

    const clan = await finalizeClanCreation(guild, member, name, tag, color);

    await interaction.editReply({
      embeds: [
        successEmbed(
          `Clan **${clan.name}** [${clan.tag}] created — you're the leader!\n\n` +
            "**Next steps:**\n" +
            "1. Teammates link Steam with `/link set`\n" +
            `2. Invite them: \`/clan invite user:@name\`\n` +
            "3. Post recruitment: `/clan recruit`\n\n" +
            `Max clan size: **${interaction.guildId ? getMaxClanSize(interaction.guildId) : config.maxClanSize}** members.`
        ),
      ],
    });
    return;
  }

  if (sub === "invite") {
    const target = interaction.options.getUser("user", true);
    const clan = await requireLeaderOrOfficer(interaction);
    if (!clan) return;

    if (target.bot) {
      await interaction.reply({
        embeds: [errorEmbed("You can only invite real Discord users, not bots.")],
        ephemeral: true,
      });
      return;
    }

    if (clans.getByMember(target.id)) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `<@${target.id}> is already in a clan. They need to leave first with \`/clan leave\`.`
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const maxSize = interaction.guildId ? getMaxClanSize(interaction.guildId) : config.maxClanSize;
    if (clan.member_count >= maxSize) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `Your clan is full (**${maxSize}/${maxSize}**).\n\n` +
              "Remove someone with `/clan kick` before inviting."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    if (!steamLinks.get(target.id)) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `<@${target.id}> hasn't linked Steam yet.\n\n` +
              "Ask them to run `/link set`, then try again."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    clans.addMember(clan.id, target.id);
    const targetMember = interaction.guild?.members.cache.get(target.id);
    if (targetMember) await assignClanRole(targetMember, clan);

    await interaction.reply({
      embeds: [
        successEmbed(
          `<@${target.id}> joined **${clan.name}** [${clan.tag}]!\n\n` +
            `Roster: **${clan.member_count + 1}/${maxSize}** — \`/clan info\`.`
        ),
      ],
    });
    return;
  }

  if (sub === "kick") {
    const target = interaction.options.getUser("user", true);
    const clan = await requireLeader(interaction);
    if (!clan) return;

    if (target.id === interaction.user.id) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You can't kick yourself.\n\n" +
              "• Delete the clan: `/clan disband`\n" +
              "• Transfer leadership: `/clan transfer`"
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const members = clans.getMemberIds(clan.id);
    if (!members.includes(target.id)) {
      await interaction.reply({
        embeds: [errorEmbed(`<@${target.id}> isn't in your clan. See roster with \`/clan info\`.`)],
        ephemeral: true,
      });
      return;
    }

    const targetMember = interaction.guild?.members.cache.get(target.id);
    if (targetMember) await removeClanRole(targetMember, clan);
    clans.removeMember(clan.id, target.id);

    await interaction.reply({
      embeds: [successEmbed(`<@${target.id}> was removed from **${clan.name}** [${clan.tag}].`)],
    });
    return;
  }

  if (sub === "promote") {
    const target = interaction.options.getUser("user", true);
    const clan = await requireLeader(interaction);
    if (!clan) return;

    if (target.id === interaction.user.id) {
      await interaction.reply({ embeds: [errorEmbed("You're already the leader.")], ephemeral: true });
      return;
    }

    const rank = clans.getMemberRank(clan.id, target.id);
    if (!rank) {
      await interaction.reply({
        embeds: [errorEmbed(`<@${target.id}> isn't in your clan.`)],
        ephemeral: true,
      });
      return;
    }

    if (rank === "officer") {
      await interaction.reply({
        embeds: [errorEmbed(`<@${target.id}> is already an officer.`)],
        ephemeral: true,
      });
      return;
    }

    clans.setMemberRank(clan.id, target.id, "officer");
    await interaction.reply({
      embeds: [
        successEmbed(
          `<@${target.id}> promoted to **officer** in **${clan.name}**.\n\n` +
            "Officers can invite new members."
        ),
      ],
    });
    return;
  }

  if (sub === "demote") {
    const target = interaction.options.getUser("user", true);
    const clan = await requireLeader(interaction);
    if (!clan) return;

    const rank = clans.getMemberRank(clan.id, target.id);
    if (rank !== "officer") {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `<@${target.id}> isn't an officer.\n\n` +
              "Only officers can be demoted."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    clans.setMemberRank(clan.id, target.id, "member");
    await interaction.reply({
      embeds: [successEmbed(`<@${target.id}> demoted to member in **${clan.name}**.`)],
    });
    return;
  }

  if (sub === "transfer") {
    const target = interaction.options.getUser("user", true);
    const clan = await requireLeader(interaction);
    if (!clan) return;

    if (target.id === interaction.user.id) {
      await interaction.reply({ embeds: [errorEmbed("You're already the leader.")], ephemeral: true });
      return;
    }

    if (!clans.getMemberRank(clan.id, target.id)) {
      await interaction.reply({
        embeds: [errorEmbed(`<@${target.id}> must be in your clan to receive leadership.`)],
        ephemeral: true,
      });
      return;
    }

    clans.transferLeadership(clan.id, target.id);

    const oldLeader = interaction.guild?.members.cache.get(interaction.user.id);
    const newLeader = interaction.guild?.members.cache.get(target.id);
    const leaderRoleId = interaction.guildId ? getLeaderRoleId(interaction.guildId) : config.roles.clanLeader;
    if (oldLeader && leaderRoleId) await oldLeader.roles.remove(leaderRoleId).catch(() => {});
    if (newLeader && leaderRoleId) await newLeader.roles.add(leaderRoleId).catch(() => {});

    await interaction.reply({
      embeds: [
        successEmbed(
          `Leadership of **${clan.name}** [${clan.tag}] transferred to <@${target.id}>.\n\n` +
            "You are now a regular member."
        ),
      ],
    });
    return;
  }

  if (sub === "leave") {
    const clan = clans.getByMember(interaction.user.id);
    if (!clan) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You're not in a clan.\n\n" +
              "Create one with `/clan create` or join via the clan panel."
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
            "Leaders can't leave.\n\n" +
              "• Transfer: `/clan transfer user:@member`\n" +
              "• Disband: `/clan disband`"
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
            "Join another when a clan is recruiting or a leader invites you."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "info") {
    const clan = clans.getByMember(interaction.user.id);
    if (!clan) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "You're not in a clan yet.\n\n" +
              "**Start one:** `/clan create name:My Clan tag:MC`\n" +
              "**Join one:** `/clan list` then use the panel **Join Clan** button"
          ),
        ],
        ephemeral: false,
      });
      return;
    }

    await interaction.reply({ embeds: [buildClanInfoEmbed(clan, interaction.guildId ?? undefined)] });
    return;
  }

  if (sub === "list") {
    await interaction.reply({ embeds: [buildClanListEmbed(interaction.guildId ?? undefined)] });
    return;
  }

  if (sub === "recruit") {
    const clan = await requireLeader(interaction);
    if (!clan) return;

    const message = interaction.options.getString("message")?.trim();
    const channel = interaction.channel;
    if (!channel?.isTextBased() || channel.isDMBased()) {
      await interaction.reply({
        embeds: [errorEmbed("Run this in a channel where recruits can see the post.")],
        ephemeral: true,
      });
      return;
    }

    clans.update(clan.id, {
      recruitment_message: message ?? `Join **${clan.name}** [${clan.tag}]!`,
      recruitment_active: true,
    });

    const updated = clans.getById(clan.id)!;
    const embed = buildClanInfoEmbed(updated, interaction.guildId ?? undefined).setTitle(
      `📢 Recruitment — ${updated.name} [${updated.tag}]`
    );

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`clan_recruit:apply:${clan.id}`)
        .setLabel("Apply to Join")
        .setStyle(ButtonStyle.Success)
        .setEmoji("🤝")
    );

    await channel.send({ embeds: [embed], components: [row] });

    await interaction.reply({
      embeds: [
        successEmbed(
          `Recruitment posted in ${channel}!\n\n` +
            "Players can click **Apply to Join** or use the clan panel.\n" +
            "Recruitment stays active until you disband the clan."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "disband") {
    const clan = await requireLeader(interaction);
    if (!clan) return;

    const guild = interaction.guild;
    if (!guild) return;

    await disbandClan(guild, clan);

    await interaction.reply({
      embeds: [
        successEmbed(
          `Clan **${clan.name}** [${clan.tag}] has been disbanded.\n\n` +
            `Create cooldown applies before you can create again.`
        ),
      ],
    });
  }
}

async function handleAdmin(interaction: ChatInputCommandInteraction, sub: string) {
  const member = interaction.member;
  if (!member || !("permissions" in member) || !isBotAdmin(member as import("discord.js").GuildMember)) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Admin commands require **Manage Server** or the configured `ADMIN_ROLE_ID`.\n\n" +
            "Regular players should use `/clan create`, `/clan invite`, etc."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "list") {
    const all = clans.getAll();
    if (all.length === 0) {
      await interaction.reply({ embeds: [successEmbed("No clans on this server.")] });
      return;
    }

    const lines = all
      .map((c) => {
        const count = clans.getMembers(c.id).length;
        return `**[${c.tag}]** ${c.name} — leader <@${c.leader_id}> — ${count} members`;
      })
      .join("\n");

    await interaction.reply({
      embeds: [
        buildClanListEmbed(interaction.guildId ?? undefined)
          .setTitle("🛡️ Admin — All Clans")
          .setDescription(lines),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "edit") {
    const query = interaction.options.getString("clan", true).trim();
    const clan = findClanByQuery(query);
    if (!clan) {
      await interaction.reply({
        embeds: [errorEmbed(`No clan found matching **${query}**.`)],
        ephemeral: true,
      });
      return;
    }

    const newName = interaction.options.getString("name")?.trim();
    const newTag = interaction.options.getString("tag")?.trim().toUpperCase();
    const colorInput = interaction.options.getString("color")?.trim();

    if (!newName && !newTag && !colorInput) {
      await interaction.reply({
        embeds: [errorEmbed("Provide at least one of: `name`, `tag`, `color`.")],
        ephemeral: true,
      });
      return;
    }

    const patch: { name?: string; tag?: string; color?: number } = {};
    if (newName) {
      if (clans.getByName(newName) && newName.toLowerCase() !== clan.name.toLowerCase()) {
        await interaction.reply({ embeds: [errorEmbed("That name is already taken.")], ephemeral: true });
        return;
      }
      patch.name = newName;
    }
    if (newTag) {
      if (clans.getByTag(newTag) && newTag !== clan.tag) {
        await interaction.reply({ embeds: [errorEmbed("That tag is already taken.")], ephemeral: true });
        return;
      }
      patch.tag = newTag;
    }
    if (colorInput) {
      const color = parseHexColor(colorInput);
      if (color === null) {
        await interaction.reply({
          embeds: [errorEmbed("Invalid color. Use hex like `CD412B`.")],
          ephemeral: true,
        });
        return;
      }
      patch.color = color;
    }

    clans.update(clan.id, patch);
    const updated = clans.getById(clan.id)!;
    if (interaction.guild) await updateClanDiscordAppearance(interaction.guild, updated);

    await interaction.reply({
      embeds: [successEmbed(`Updated **${updated.name}** [${updated.tag}].`)],
      ephemeral: true,
    });
    return;
  }

  if (sub === "delete" || sub === "force-disband") {
    const query = interaction.options.getString("clan", true).trim();
    const clan = findClanByQuery(query);

    if (!clan) {
      await interaction.reply({
        embeds: [
          errorEmbed(
            `No clan found matching **${query}**.\n\n` +
              "Try the exact name or tag. Use `/clan admin list` to see all clans."
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const guild = interaction.guild;
    if (!guild) return;

    await disbandClan(guild, clan);

    await interaction.reply({
      embeds: [
        successEmbed(
          `Force-disbanded **${clan.name}** [${clan.tag}].\n\n` +
            "All members were removed and Discord roles/channels were cleaned up."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  if (sub === "force-kick") {
    const target = interaction.options.getUser("user", true);
    const clan = clans.getByMember(target.id);
    if (!clan) {
      await interaction.reply({ embeds: [errorEmbed("That user isn't in a clan.")], ephemeral: true });
      return;
    }
    if (clans.isLeader(clan.id, target.id)) {
      await interaction.reply({
        embeds: [errorEmbed("Can't force-kick the leader. Use `/clan admin force-disband` instead.")],
        ephemeral: true,
      });
      return;
    }

    const guild = interaction.guild;
    if (!guild) return;

    const targetMember = guild.members.cache.get(target.id);
    if (targetMember) await removeClanRole(targetMember, clan);
    clans.removeMember(clan.id, target.id);

    await interaction.reply({
      embeds: [successEmbed(`Removed <@${target.id}> from [${clan.tag}].`)],
      ephemeral: true,
    });
    return;
  }

  if (sub === "force-invite") {
    const query = interaction.options.getString("clan", true).trim();
    const target = interaction.options.getUser("user", true);
    const clan = findClanByQuery(query);
    const guild = interaction.guild;
    if (!guild) return;

    if (!clan) {
      await interaction.reply({ embeds: [errorEmbed(`No clan found matching **${query}**.`)], ephemeral: true });
      return;
    }
    if (target.bot) {
      await interaction.reply({ embeds: [errorEmbed("Can't add bots to clans.")], ephemeral: true });
      return;
    }
    if (clans.getByMember(target.id)) {
      await interaction.reply({ embeds: [errorEmbed("User is already in a clan.")], ephemeral: true });
      return;
    }

    const maxSize = getMaxClanSize(guild.id);
    if (clans.getMembers(clan.id).length >= maxSize) {
      await interaction.reply({ embeds: [errorEmbed("Clan is full.")], ephemeral: true });
      return;
    }

    clans.addMember(clan.id, target.id);
    const targetMember = guild.members.cache.get(target.id);
    if (targetMember) await assignClanRole(targetMember, clan);

    await interaction.reply({
      embeds: [successEmbed(`Added <@${target.id}> to **${clan.name}** [${clan.tag}].`)],
      ephemeral: true,
    });
  }
}
