import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { rustEmbed, errorEmbed, successEmbed } from "../utils/embeds";
import { config } from "../config";

export const data = new SlashCommandBuilder()
  .setName("ticket")
  .setDescription("Open a private support channel — only you and staff can see it")
  .addStringOption((opt) =>
    opt
      .setName("reason")
      .setDescription("What do you need help with?")
      .setRequired(true)
      .addChoices(
        { name: "General Support", value: "support" },
        { name: "Report Player", value: "report" },
        { name: "Clan Issue", value: "clan" },
        { name: "Ban Appeal", value: "appeal" },
        { name: "Store / VIP", value: "store" }
      )
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const reason = interaction.options.getString("reason", true);
  const guild = interaction.guild;

  if (!guild) {
    await interaction.reply({
      embeds: [errorEmbed("This command only works inside a Discord server, not in DMs.")],
      ephemeral: true,
    });
    return;
  }

  if (!config.ticketCategoryId) {
    await interaction.reply({
      embeds: [
        errorEmbed(
          "Tickets aren't set up yet — an admin needs to add `TICKET_CATEGORY_ID` to the bot's `.env` file.\n\n" +
            "They should create a **Tickets** category in Discord, copy its ID, and restart the bot."
        ),
      ],
      ephemeral: true,
    });
    return;
  }

  const reasonLabels: Record<string, string> = {
    support: "General Support",
    report: "Report Player",
    clan: "Clan Issue",
    appeal: "Ban Appeal",
    store: "Store / VIP",
  };

  const reasonHints: Record<string, string> = {
    support: "Describe your question or issue and a staff member will reply here.",
    report: "Include the player's name, Steam ID if known, and what happened (with proof if you have it).",
    clan: "Tell us your clan name and what's going on — we'll help sort it out.",
    appeal: "Explain why you were banned and why you should be unbanned. Be honest and detailed.",
    store: "Tell us what you purchased or need help with regarding VIP/store items.",
  };

  await interaction.deferReply({ ephemeral: true });

  try {
    const channel = await guild.channels.create({
      name: `ticket-${interaction.user.username}`.slice(0, 100).toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      type: ChannelType.GuildText,
      parent: config.ticketCategoryId,
      topic: `Support ticket — ${reasonLabels[reason] ?? reason} — opened by ${interaction.user.tag}`,
      permissionOverwrites: [
        { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        ...(config.roles.staff
          ? [
              {
                id: config.roles.staff,
                allow: [
                  PermissionFlagsBits.ViewChannel,
                  PermissionFlagsBits.SendMessages,
                  PermissionFlagsBits.ReadMessageHistory,
                  PermissionFlagsBits.ManageChannels,
                ],
              },
            ]
          : []),
      ],
    });

    const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("close_ticket")
        .setLabel("Close Ticket")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("🔒")
    );

    const embed = rustEmbed("🎫 Support Ticket Opened")
      .setDescription(
        `Hi <@${interaction.user.id}> — thanks for reaching out!\n\n` +
          `**Category:** ${reasonLabels[reason] ?? reason}\n` +
          `**Opened by:** ${interaction.user.tag}\n\n` +
          (reasonHints[reason] ?? "A staff member will be with you shortly.")
      )
      .addFields(
        {
          name: "While you wait",
          value:
            "• Stay in this channel — we'll reply here\n" +
            "• You can upload screenshots\n" +
            "• Click **Close Ticket** below when you're done",
          inline: false,
        },
        {
          name: "Staff",
          value: config.roles.staff
            ? `<@&${config.roles.staff}> — new ticket!`
            : "A team member will be with you shortly.",
          inline: false,
        }
      );

    await channel.send({ content: `<@${interaction.user.id}>`, embeds: [embed], components: [closeRow] });

    await interaction.editReply({
      embeds: [
        successEmbed(
          `Your ticket is ready: <#${channel.id}>\n\n` +
            "Head over there and describe your issue. Only you and staff can see that channel."
        ),
      ],
    });
  } catch (err) {
    console.error("Failed to create ticket:", err);
    await interaction.editReply({
      embeds: [
        errorEmbed(
          "I couldn't create your ticket channel. This usually means:\n\n" +
            "• The bot is missing **Manage Channels** permission\n" +
            "• `TICKET_CATEGORY_ID` in `.env` is wrong\n" +
            "• The bot's role is below the ticket category in Server Settings → Roles\n\n" +
            "Ask a server admin to check these, then try again."
        ),
      ],
    });
  }
}
