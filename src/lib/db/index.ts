import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pgClient: ReturnType<typeof postgres> | undefined;
  drizzleDb: PostgresJsDatabase<typeof schema> | undefined;
};

export function hasConfiguredDatabaseUrl(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && !url.includes("[YOUR-PASSWORD]"));
}

function createPgClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes("[YOUR-PASSWORD]")) {
    throw new Error(
      "DATABASE_URL is not configured with a valid password in .env.local. " +
        "Set DATABASE_URL and DIRECT_URL before executing Drizzle queries."
    );
  }
  // prepare: false is required when connecting through Supabase's PgBouncer transaction pooler (port 6543)
  return postgres(connectionString, {
    prepare: false,
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!globalForDb.drizzleDb) {
    const client = globalForDb.pgClient ?? createPgClient();
    globalForDb.pgClient = client;
    globalForDb.drizzleDb = drizzle(client, { schema });
  }
  return globalForDb.drizzleDb;
}

export const db = new Proxy({} as PostgresJsDatabase<typeof schema>, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export { schema };
