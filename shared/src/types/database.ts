export type DbObjectType = 'TABLE' | 'VIEW' | 'PROCEDURE' | 'FUNCTION' | 'TRIGGER' | 'JOB_STEP' | 'PACKAGE' | 'SYNONYM' | 'SEQUENCE';

export type DatabaseEngine = 'sqlserver' | 'oracle';

export interface DbConnection {
  id: string;
  name: string;
  engine: DatabaseEngine;
  server: string;
  defaultDatabase?: string;
  port: number;
  authenticationType: 'sql' | 'windows';
  user?: string;
  password?: string;
  // SQL Server specific
  encrypt: boolean;
  trustServerCertificate: boolean;
  // Oracle specific
  serviceName?: string;
  sid?: string;
}

export interface DbDatabase {
  name: string;
  databaseId: number;
  stateDesc: string;
}

export interface DbObject {
  objectId: number;
  schemaName: string;
  objectName: string;
  objectType: DbObjectType;
  typeDesc: string;
  createDate: string;
  modifyDate: string;
  database?: string;
}
