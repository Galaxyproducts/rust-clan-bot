import { Client, GatewayIntentBits, Partials } from "discord.js";
import { config } from "./config";
import { handleReady } from "./events/ready";
import { handleInteraction } from "./events/interactionCreate";
import { handleGuildMemberAdd } from "./events/guildMemberAdd";
import "./database/db";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
  ],
  partials: [Partials.GuildMember],
});

client.once("ready", (readyClient) => handleReady(readyClient));
client.on("interactionCreate", handleInteraction);
client.on("guildMemberAdd", handleGuildMemberAdd);

client.login(config.token).catch((err) => {
  console.error("\n❌ Bot failed to log in.\n");
  if (String(err.message).includes("TOKEN_INVALID") || String(err.message).includes("401")) {
    console.error("   Your DISCORD_TOKEN in .env is missing or incorrect.");
    console.error("   Get a new token: Developer Portal → Your App → Bot → Reset Token\n");
  } else {
    console.error("   ", err.message ?? err, "\n");
  }
  process.exit(1);
});
