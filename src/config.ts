import dotenv from "dotenv";

dotenv.config();

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

export const config = {
  token: required("DISCORD_TOKEN"),
  clientId: process.env.CLIENT_ID ?? "",
  guildId: process.env.GUILD_ID ?? "",
  server: {
    name: process.env.SERVER_NAME ?? "Rust Server",
    ip: process.env.RUST_SERVER_IP ?? "127.0.0.1",
    port: parseInt(process.env.RUST_SERVER_PORT ?? "28015", 10),
    queryPort: parseInt(process.env.RUST_SERVER_QUERY_PORT ?? "28017", 10),
    map: process.env.SERVER_MAP ?? "Procedural Map",
    wipeDay: process.env.SERVER_WIPE_DAY ?? "Thursday",
    wipeTime: process.env.SERVER_WIPE_TIME ?? "18:00 UTC",
    connectString: process.env.CONNECT_STRING ?? "connect 127.0.0.1:28015",
    battlemetricsId: process.env.BATTLEMETRICS_ID ?? "",
  },
  roles: {
    verified: process.env.VERIFIED_ROLE_ID ?? "",
    clanLeader: process.env.CLAN_LEADER_ROLE_ID ?? "",
    staff: process.env.STAFF_ROLE_ID ?? "",
    admin: process.env.ADMIN_ROLE_ID ?? "",
  },
  ticketCategoryId: process.env.TICKET_CATEGORY_ID ?? "",
  clanCategoryId: process.env.CLAN_CATEGORY_ID ?? "",
  createClanChannels: process.env.CREATE_CLAN_CHANNELS === "true",
  maxClanSize: parseInt(process.env.MAX_CLAN_SIZE ?? "8", 10),
  clanCreateCooldownHours: parseInt(process.env.CLAN_CREATE_COOLDOWN_HOURS ?? "24", 10),
};
