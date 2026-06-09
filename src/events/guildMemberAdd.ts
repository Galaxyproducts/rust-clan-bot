import { GuildMember, TextChannel } from "discord.js";
import { rustEmbed } from "../utils/embeds";
import { config } from "../config";

export async function handleGuildMemberAdd(member: GuildMember) {
  const channel = member.guild.channels.cache.find(
    (c) => c.name === "welcome" || c.name === "general"
  );

  if (!channel?.isTextBased()) return;

  const embed = rustEmbed(`👋 Welcome to ${config.server.name}!`)
    .setDescription(
      `Hey <@${member.id}> — glad you're here!\n\n` +
        "This Discord is home base for our Rust community. Here's how to get started:"
    )
    .addFields(
      {
        name: "1️⃣ Link your Steam",
        value: "Run `/link set` with your Steam64 ID ([find it here](https://steamid.io)) to get verified.",
        inline: false,
      },
      {
        name: "2️⃣ Check the server",
        value: "`/server` — see if we're online\n`/connect` — get the join command\n`/wipe` — next wipe time",
        inline: false,
      },
      {
        name: "3️⃣ Join the community",
        value: "`/apply` — whitelist application\n`/clan create` — start a clan\n`/ticket` — talk to staff privately",
        inline: false,
      },
      {
        name: "Need a hand?",
        value: "Type `/help` anytime for the full command list with examples.",
        inline: false,
      }
    )
    .setThumbnail(member.user.displayAvatarURL());

  await (channel as TextChannel).send({ embeds: [embed] }).catch(() => {});
}
