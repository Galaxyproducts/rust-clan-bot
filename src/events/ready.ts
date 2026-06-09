import { Client, ActivityType } from "discord.js";
import { config } from "../config";
import { queryRustServer } from "../services/rustServer";

export async function handleReady(client: Client<true>) {
  const user = client.user;
  console.log(`Logged in as ${user.tag}`);

  async function updatePresence() {
    const status = await queryRustServer();
    if (status.online && status.players !== undefined && status.maxPlayers !== undefined) {
      user.setActivity(`${status.players}/${status.maxPlayers} players`, {
        type: ActivityType.Watching,
      });
    } else {
      user.setActivity(config.server.name, { type: ActivityType.Playing });
    }
  }

  await updatePresence();
  setInterval(updatePresence, 60_000);
}
