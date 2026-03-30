import sql from 'mssql';
import { DbConnection } from '@mapdb/shared';

const pools = new Map<string, sql.ConnectionPool>();

export function buildConfig(conn: DbConnection, database?: string): sql.config {
  return {
    server: conn.server,
    port: conn.port,
    database: database || conn.defaultDatabase || 'master',
    user: conn.authenticationType === 'sql' ? conn.user : undefined,
    password: conn.authenticationType === 'sql' ? conn.password : undefined,
    options: {
      encrypt: conn.encrypt,
      trustServerCertificate: conn.trustServerCertificate,
    },
    connectionTimeout: 15000,
    requestTimeout: 30000,
  };
}

function poolKey(connectionId: string, database?: string): string {
  return `${connectionId}::${database || 'default'}`;
}

export async function getPool(conn: DbConnection, database?: string): Promise<sql.ConnectionPool> {
  const key = poolKey(conn.id, database);

  let pool = pools.get(key);
  if (pool?.connected) return pool;

  pool = new sql.ConnectionPool(buildConfig(conn, database));
  await pool.connect();
  pools.set(key, pool);
  return pool;
}

export async function testConnection(conn: DbConnection): Promise<boolean> {
  const pool = await getPool(conn);
  const result = await pool.request().query('SELECT 1 AS ok');
  return result.recordset[0]?.ok === 1;
}

export async function closePool(connectionId: string): Promise<void> {
  for (const [key, pool] of pools.entries()) {
    if (key.startsWith(connectionId + '::')) {
      await pool.close();
      pools.delete(key);
    }
  }
}

export async function closeAllPools(): Promise<void> {
  for (const pool of pools.values()) {
    await pool.close();
  }
  pools.clear();
}
