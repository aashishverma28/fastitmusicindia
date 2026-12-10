import { Pool, PoolClient, QueryResultRow } from "pg";

const globalForCreatorsPool = globalThis as unknown as {
  creatorsPool?: Pool;
};

function getPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured in environment variables.");
  }

  if (!globalForCreatorsPool.creatorsPool) {
    globalForCreatorsPool.creatorsPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      ssl:
        process.env.NODE_ENV === "production" ||
        connectionString.includes("supabase.com")
          ? { rejectUnauthorized: false }
          : false,
    });
  }

  return globalForCreatorsPool.creatorsPool;
}

export async function queryCreatorDb<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const pool = getPool();
  const result = await pool.query<T>(sql, params);
  return result.rows;
}

export async function queryCreatorOne<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await queryCreatorDb<T>(sql, params);
  return rows[0] ?? null;
}

export async function withCreatorTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function logCreatorActivity(
  creatorId: number,
  actionType: string,
  summary: string
): Promise<void> {
  await queryCreatorDb(
    `INSERT INTO creators.activity_logs (creator_id, action_type, summary)
     VALUES ($1, $2, $3)`,
    [creatorId, actionType, summary]
  );
}

export function maskPanNumber(pan: string): string {
  const clean = pan.trim().toUpperCase();
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 2)}XXXX${clean.slice(-4)}`;
}

export function maskAccountNumber(acct: string): string {
  const clean = acct.replace(/\s+/g, "");
  if (clean.length <= 4) return clean;
  return `${"•".repeat(Math.max(clean.length - 4, 4))}${clean.slice(-4)}`;
}
