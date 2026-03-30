import { DbConnection, DbDatabase, DbObject, DatabaseEngine } from './database';
import { DependencyTree } from './dependency';

export interface CreateConnectionRequest {
  name: string;
  engine: DatabaseEngine;
  server: string;
  defaultDatabase?: string;
  port?: number;
  authenticationType: 'sql' | 'windows';
  user?: string;
  password?: string;
  encrypt?: boolean;
  trustServerCertificate?: boolean;
  // Oracle
  serviceName?: string;
  sid?: string;
}

export interface ConnectionResponse {
  id: string;
  name: string;
  engine: DatabaseEngine;
  server: string;
  defaultDatabase?: string;
  port: number;
  authenticationType: 'sql' | 'windows';
  user?: string;
}

export interface DatabaseListResponse {
  databases: DbDatabase[];
}

export interface ObjectSearchResponse {
  objects: DbObject[];
}

export interface DependencyResponse extends DependencyTree {}

export interface ErrorResponse {
  error: string;
  details?: string;
}
