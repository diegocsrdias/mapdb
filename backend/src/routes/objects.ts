import { Router, Request, Response } from 'express';
import { ObjectSearchResponse, ErrorResponse } from '@mapdb/shared';
import { getConnection } from '../services/connectionManager.js';
import { searchObjects as searchSqlServer } from '../services/objectService.js';

export const objectsRouter = Router();

objectsRouter.get('/:connId/databases/:dbName/objects', async (req: Request, res: Response) => {
  try {
    const connId = req.params.connId as string;
    const dbName = req.params.dbName as string;
    const { search, type, limit } = req.query;

    const conn = getConnection(connId);
    if (!conn) {
      res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
      return;
    }

    let objects;
    if (conn.engine === 'oracle') {
      const { searchObjects: searchOracle } = await import('../services/oracle/objectService.js');
      objects = await searchOracle(connId, dbName, search as string | undefined, type as string | undefined, limit ? parseInt(limit as string) : undefined);
    } else {
      objects = await searchSqlServer(connId, dbName, search as string | undefined, type as string | undefined, limit ? parseInt(limit as string) : undefined);
    }

    const response: ObjectSearchResponse = { objects };
    res.json(response);
  } catch (err: any) {
    res.status(500).json({ error: err.message } as ErrorResponse);
  }
});
