declare module "gamedig" {
  interface QueryOptions {
    type: string;
    host: string;
    port: number;
    maxAttempts?: number;
    socketTimeout?: number;
  }

  interface QueryResult {
    name: string;
    map?: string;
    players: unknown[];
    maxplayers: number;
    ping: number;
  }

  export function query(options: QueryOptions): Promise<QueryResult>;
}
