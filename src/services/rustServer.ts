import Gamedig from "gamedig";
import { config } from "../config";

export interface ServerStatus {
  online: boolean;
  name?: string;
  players?: number;
  maxPlayers?: number;
  map?: string;
  ping?: number;
  error?: string;
}

export async function queryRustServer(): Promise<ServerStatus> {
  try {
    const result = await Gamedig.query({
      type: "rust",
      host: config.server.ip,
      port: config.server.queryPort,
      maxAttempts: 2,
      socketTimeout: 5000,
    });

    return {
      online: true,
      name: result.name,
      players: result.players.length,
      maxPlayers: result.maxplayers,
      map: result.map ?? config.server.map,
      ping: result.ping,
    };
  } catch {
    return { online: false, error: "Server offline or unreachable" };
  }
}

export function getNextWipeDate(): Date {
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const targetDay = days.findIndex((d) => d.toLowerCase() === config.server.wipeDay.toLowerCase());
  const now = new Date();
  const next = new Date(now);

  const dayDiff = targetDay >= 0 ? (targetDay - now.getDay() + 7) % 7 : 4;
  next.setDate(now.getDate() + (dayDiff === 0 ? 7 : dayDiff));

  const timeMatch = config.server.wipeTime.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    next.setHours(parseInt(timeMatch[1], 10), parseInt(timeMatch[2], 10), 0, 0);
  } else {
    next.setHours(18, 0, 0, 0);
  }

  if (next <= now) next.setDate(next.getDate() + 7);
  return next;
}

export function formatTimeUntil(date: Date): string {
  const ms = date.getTime() - Date.now();
  const days = Math.floor(ms / (1000 * 60 * 60 * 24));
  const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  return `${days}d ${hours}h ${minutes}m`;
}
