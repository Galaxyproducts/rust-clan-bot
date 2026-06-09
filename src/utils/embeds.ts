import { EmbedBuilder, ColorResolvable } from "discord.js";
import { config } from "../config";

export const colors = {
  rust: 0xcd412b as ColorResolvable,
  success: 0x57f287 as ColorResolvable,
  error: 0xed4245 as ColorResolvable,
  info: 0x5865f2 as ColorResolvable,
  warning: 0xfee75c as ColorResolvable,
};

export function rustEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder()
    .setColor(colors.rust)
    .setTitle(title)
    .setFooter({ text: config.server.name })
    .setTimestamp();

  if (description) embed.setDescription(description);
  return embed;
}

export function successEmbed(description: string) {
  return new EmbedBuilder().setColor(colors.success).setDescription(`✅ ${description}`);
}

export function errorEmbed(description: string) {
  return new EmbedBuilder().setColor(colors.error).setDescription(`❌ ${description}`);
}
