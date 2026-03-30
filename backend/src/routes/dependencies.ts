import { Router, Request, Response } from 'express';
import { DependencyResponse, ErrorResponse } from '@mapdb/shared';
import { getConnection } from '../services/connectionManager.js';
import { getDependencies as getSqlServerDeps, resolveObjectId } from '../services/dependencyService.js';

export const dependenciesRouter = Router();

dependenciesRouter.get(
  '/:connId/databases/:dbName/objects/:objectId/dependencies',
  async (req: Request, res: Response) => {
    try {
      const connId = req.params.connId as string;
      const dbName = req.params.dbName as string;
      const objectId = req.params.objectId as string;
      const { direction, maxDepth } = req.query;

      const conn = getConnection(connId);
      if (!conn) {
        res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
        return;
      }

      let tree;
      if (conn.engine === 'oracle') {
        const { getDependencies: getOracleDeps } = await import('../services/oracle/dependencyService.js');
        // For Oracle, we need the object name - resolve from objectId
        // The objectId from Oracle is the OBJECT_ID from ALL_OBJECTS
        const oracledb = await import('oracledb');
        const { getOracleConnection } = await import('../config/oracleDatabase.js');
        const oraConn = await getOracleConnection(conn);
        try {
          const result = await oraConn.execute(
            `SELECT owner AS "owner", object_name AS "name" FROM all_objects WHERE object_id = :id`,
            { id: parseInt(objectId) },
            { outFormat: oracledb.default.OUT_FORMAT_OBJECT }
          );
          const rows = result.rows as any[];
          if (!rows || rows.length === 0) throw new Error('Object not found');
          tree = await getOracleDeps(
            connId, rows[0].owner, rows[0].name,
            (direction as 'both' | 'up' | 'down') || 'both',
            maxDepth ? parseInt(maxDepth as string) : 10
          );
        } finally {
          await oraConn.close();
        }
      } else {
        tree = await getSqlServerDeps(
          connId, dbName, parseInt(objectId),
          (direction as 'both' | 'up' | 'down') || 'both',
          maxDepth ? parseInt(maxDepth as string) : 10
        );
      }

      res.json(tree as DependencyResponse);
    } catch (err: any) {
      res.status(500).json({ error: err.message } as ErrorResponse);
    }
  }
);

// Resolve by name (for cross-database objects that have objectId=0)
dependenciesRouter.get(
  '/:connId/databases/:dbName/dependencies-by-name',
  async (req: Request, res: Response) => {
    try {
      const connId = req.params.connId as string;
      const dbName = req.params.dbName as string;
      const { schema, name, direction, maxDepth } = req.query;

      if (!name) {
        res.status(400).json({ error: 'name is required' } as ErrorResponse);
        return;
      }

      const conn = getConnection(connId);
      if (!conn) {
        res.status(404).json({ error: 'Connection not found' } as ErrorResponse);
        return;
      }

      let tree;
      if (conn.engine === 'oracle') {
        const { getDependencies: getOracleDeps } = await import('../services/oracle/dependencyService.js');
        tree = await getOracleDeps(
          connId, (schema as string) || dbName, name as string,
          (direction as 'both' | 'up' | 'down') || 'both',
          maxDepth ? parseInt(maxDepth as string) : 10
        );
      } else {
        const objectId = await resolveObjectId(connId, dbName, (schema as string) || 'dbo', name as string);
        tree = await getSqlServerDeps(
          connId, dbName, objectId,
          (direction as 'both' | 'up' | 'down') || 'both',
          maxDepth ? parseInt(maxDepth as string) : 10
        );
      }

      res.json(tree);
    } catch (err: any) {
      res.status(500).json({ error: err.message } as ErrorResponse);
    }
  }
);
