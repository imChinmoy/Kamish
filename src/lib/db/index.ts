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

  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  // Keep pool size compact for PgBouncer transaction pooler (port 6543) with prepare: false
  return postgres(connectionString, {
    prepare: false,
    max: isServerless ? 3 : 8,
    idle_timeout: 20,
    max_lifetime: 1800,
    connect_timeout: 10,
    connection: {
      statement_timeout: 15_000,
    },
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
