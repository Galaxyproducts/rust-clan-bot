import { REST, Routes } from "discord.js";
import { config } from "./config";
import { commands } from "./commands";

const rest = new REST().setToken(config.token);

async function deploy() {
  const body = commands.map((cmd) => cmd.data.toJSON());

  if (!config.clientId || !config.guildId) {
    console.error("\n❌ Missing CLIENT_ID or GUILD_ID in your .env file.\n");
    console.error("   CLIENT_ID  → Developer Portal → General Information → Application ID");
    console.error("   GUILD_ID   → Right-click your Discord server → Copy Server ID\n");
    console.error("   After filling those in, run: npm run deploy-commands\n");
    process.exit(1);
  }

  console.log(`\n📡 Registering ${body.length} slash commands for guild ${config.guildId}…`);

  await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });

  console.log(`✅ Done! ${body.length} commands are live in your server.`);
  console.log("   Try typing / in Discord — you should see /help, /server, /clan, etc.\n");
}

deploy().catch((err) => {
  console.error("\n❌ Failed to deploy commands:\n", err.message ?? err);
  if (String(err.message).includes("401")) {
    console.error("\n   Your DISCORD_TOKEN is invalid. Copy a fresh token from the Developer Portal.\n");
  }
  if (String(err.message).includes("403")) {
    console.error("\n   The bot may not be in your server, or CLIENT_ID / GUILD_ID is wrong.\n");
  }
  process.exit(1);
});
