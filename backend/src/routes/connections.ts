import { Router, Request, Response } from 'express';
import { CreateConnectionRequest, ConnectionResponse, ErrorResponse } from '@mapdb/shared';
import { createConnection, getAllConnections, getConnection, deleteConnection, setConnection } from '../services/connectionManager.js';
import { testConnection, closePool } from '../config/database.js';
import type { DbConnection } from '@mapdb/shared';

export const connectionsRouter = Router();

function toConnectionResponse(conn: any): ConnectionResponse {
  return {
    id: conn.id,
    name: conn.name,
    engine: conn.engine,
    server: conn.server,
    defaultDatabase: conn.defaultDatabase,
    port: conn.port,
    authenticationType: conn.authenticationType,
    user: conn.user,
  };
}

connectionsRouter.post('/', async (req: Request, res: Response) => {
  try {
    const body: CreateConnectionRequest = req.body;
    const conn = createConnection(body);

    try {
      if (conn.engine === 'oracle') {
        const { testOracleConnection } = await import('../config/oracleDatabase.js');
        await testOracleConnection(conn);
      } else {
        await testConnection(conn);
      }
    } catch (err: any) {
      console.warn(`Connection created but test failed: ${err.message}`);
    }

    res.status(201).json(toConnectionResponse(conn));
  } catch (err: any) {
    res.status(400).json({ error: err.message } as ErrorResponse);
  }
});

connectionsRouter.get('/', (_req: Request, res: Response) => {
  const connections = getAllConnections().map(conn => toConnectionResponse(conn));
  res.json(connections);
});

connectionsRouter.get('/:id', (req: Request, res: Response) => {
  const conn = getConnection(req.params.id as string);
  if (!conn) {
    res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
    return;
  }

  res.json({
    ...conn,
    password: undefined,
  });
});

connectionsRouter.put('/:id', async (req: Request, res: Response) => {
  try {
    const existing = getConnection(req.params.id as string);
    if (!existing) {
      res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
      return;
    }

    const body: CreateConnectionRequest = req.body;
    const engine = body.engine === 'oracle' ? 'oracle' : 'sqlserver';
    const name = String(body.name || '').trim();
    const server = String(body.server || '').trim();
    const defaultDatabase = body.defaultDatabase?.trim() || undefined;
    const authenticationType = engine === 'oracle'
      ? 'sql'
      : (body.authenticationType === 'windows' ? 'windows' : 'sql');

    if (!name || !server) {
      res.status(400).json({ error: 'Nome e servidor sao obrigatorios' } as ErrorResponse);
      return;
    }

    const updatedConnection: DbConnection = {
      ...existing,
      name,
      engine,
      server,
      defaultDatabase,
      port: body.port || (engine === 'oracle' ? 1521 : 1433),
      authenticationType,
      user: body.user?.trim() || undefined,
      password: body.password ? body.password : existing.password,
      encrypt: body.encrypt ?? false,
      trustServerCertificate: body.trustServerCertificate ?? true,
      serviceName: body.serviceName?.trim() || undefined,
      sid: body.sid?.trim() || undefined,
    };

    await closePool(existing.id);
    if (existing.engine === 'oracle' || updatedConnection.engine === 'oracle') {
      const { closeOraclePool } = await import('../config/oracleDatabase.js');
      await closeOraclePool(existing.id);
    }

    setConnection(updatedConnection);
    res.json(toConnectionResponse(updatedConnection));
  } catch (err: any) {
    res.status(400).json({ error: err.message } as ErrorResponse);
  }
});

connectionsRouter.post('/:id/test', async (req: Request, res: Response) => {
  try {
    const conn = getConnection(req.params.id as string);
    if (!conn) {
      res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
      return;
    }
    if (conn.engine === 'oracle') {
      const { testOracleConnection } = await import('../config/oracleDatabase.js');
      await testOracleConnection(conn);
    } else {
      await testConnection(conn);
    }
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: `Connection test failed: ${err.message}` } as ErrorResponse);
  }
});

connectionsRouter.delete('/:id', async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const conn = getConnection(id);
  if (conn?.engine === 'oracle') {
    const { closeOraclePool } = await import('../config/oracleDatabase.js');
    await closeOraclePool(id);
  } else {
    await closePool(id);
  }
  const deleted = deleteConnection(id);
  if (!deleted) {
    res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
    return;
  }
  res.status(204).send();
});
