import * as server from "./server";
import * as wipe from "./wipe";
import * as connect from "./connect";
import * as link from "./link";
import * as clan from "./clan";
import * as ticket from "./ticket";
import * as apply from "./apply";
import * as stats from "./stats";
import * as help from "./help";
import * as setup from "./setup";

export const commands = [server, wipe, connect, link, clan, ticket, apply, stats, help, setup];

export const commandMap = new Map(commands.map((cmd) => [cmd.data.name, cmd]));
