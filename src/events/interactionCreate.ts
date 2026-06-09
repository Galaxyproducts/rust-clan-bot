import {
  Interaction,
  ChatInputCommandInteraction,
  ButtonInteraction,
  PermissionFlagsBits,
} from "discord.js";
import { commandMap } from "../commands";
import {
  handleClanPanelButton,
  handleClanPanelModal,
  handleClanPanelSelect,
  handleRecruitButton,
} from "./clanPanel";
import { PANEL_PREFIX } from "../utils/panel";

export async function handleInteraction(interaction: Interaction) {
  if (interaction.isChatInputCommand()) {
    await handleCommand(interaction);
    return;
  }

  if (interaction.isButton()) {
    if (interaction.customId === "close_ticket") {
      await handleCloseTicket(interaction);
      return;
    }
    if (interaction.customId.startsWith(`${PANEL_PREFIX}:`)) {
      await handleClanPanelButton(interaction);
      return;
    }
    if (interaction.customId.startsWith("clan_recruit:apply:")) {
      await handleRecruitButton(interaction);
      return;
    }
  }

  if (interaction.isModalSubmit()) {
    await handleClanPanelModal(interaction);
    return;
  }

  if (interaction.isStringSelectMenu()) {
    await handleClanPanelSelect(interaction);
  }
}

async function handleCommand(interaction: ChatInputCommandInteraction) {
  const command = commandMap.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (err) {
    console.error(`Error in /${interaction.commandName}:`, err);
    const msg = {
      embeds: [
        {
          color: 0xed4245,
          description:
            "❌ Something went wrong on our end while running that command.\n\n" +
            "Please try again in a moment. If it keeps happening, open a `/ticket` and tell staff which command failed.",
        },
      ],
      ephemeral: true,
    };
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(msg).catch(() => {});
    } else {
      await interaction.reply(msg).catch(() => {});
    }
  }
}

async function handleCloseTicket(interaction: ButtonInteraction) {
  const channel = interaction.channel;
  if (!channel?.isTextBased() || channel.isDMBased()) return;

  const isStaff = interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels);
  const isOwner = channel.name.includes(interaction.user.username.toLowerCase());

  if (!isStaff && !isOwner) {
    await interaction.reply({
      content:
        "❌ Only the person who opened this ticket or a staff member can close it.\n\n" +
        "If you need help, wait for staff to respond in this channel.",
      ephemeral: true,
    });
    return;
  }

  await interaction.reply({
    content: "🔒 Closing this ticket in **5 seconds**… Thanks for reaching out!",
  });
  setTimeout(() => channel.delete().catch(() => {}), 5000);
}
