import { DbObjectType } from './database';

export interface DependencyNode {
  id: string;
  objectId: number;
  schemaName: string;
  objectName: string;
  objectType: DbObjectType;
  database: string;
  depth: number;
}

export interface DependencyEdge {
  source: string;
  target: string;
  direction: 'references' | 'referenced_by';
  depth: number;
}

export interface DependencyTree {
  root: {
    objectId: number;
    schemaName: string;
    objectName: string;
    objectType: DbObjectType;
    database: string;
  };
  nodes: DependencyNode[];
  edges: DependencyEdge[];
}
