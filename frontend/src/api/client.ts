import {
  CreateConnectionRequest,
  ConnectionResponse,
  DatabaseListResponse,
  ObjectSearchResponse,
  DependencyResponse,
  DbConnection,
} from '@mapdb/shared';

function normalizeBaseUrl(value: string): string {
  if (!value) {
    return '/api';
  }

  if (/^https?:\/\//i.test(value)) {
    return value.endsWith('/') ? value.slice(0, -1) : value;
  }

  const withLeadingSlash = value.startsWith('/') ? value : `/${value}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash.slice(0, -1) : withLeadingSlash;
}

function resolveApiBase(): string {
  const explicitBase = import.meta.env.VITE_API_BASE_PATH;
  if (explicitBase) {
    return normalizeBaseUrl(explicitBase);
  }

  const appBase = import.meta.env.BASE_URL || '/';
  const normalizedAppBase = appBase.endsWith('/') ? appBase.slice(0, -1) : appBase;
  return normalizeBaseUrl(`${normalizedAppBase}/api`);
}

const BASE = resolveApiBase();

function buildHeaders(headers?: HeadersInit): HeadersInit {
  return {
    'Content-Type': 'application/json',
    ...(headers || {}),
  };
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: buildHeaders(options?.headers),
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Connections
  createConnection: (data: CreateConnectionRequest) =>
    request<ConnectionResponse>('/connections', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getConnections: () =>
    request<ConnectionResponse[]>('/connections'),

  getConnection: (id: string) =>
    request<DbConnection>(`/connections/${id}`),

  updateConnection: (id: string, data: CreateConnectionRequest) =>
    request<ConnectionResponse>(`/connections/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  testConnection: (id: string) =>
    request<{ success: boolean }>(`/connections/${id}/test`, { method: 'POST' }),

  deleteConnection: (id: string) =>
    request<void>(`/connections/${id}`, { method: 'DELETE' }),

  // Databases
  getDatabases: (connId: string) =>
    request<DatabaseListResponse>(`/connections/${connId}/databases`),

  // Objects
  searchObjects: (connId: string, dbName: string, search?: string, type?: string) =>
    request<ObjectSearchResponse>(
      `/connections/${connId}/databases/${encodeURIComponent(dbName)}/objects?${new URLSearchParams(
        Object.entries({ search, type }).filter(([, v]) => v) as [string, string][]
      )}`
    ),

  // Script
  getScript: (connId: string, dbName: string, objectName: string, schema?: string) =>
    request<{ script: string; typeDesc: string }>(
      `/connections/${connId}/databases/${encodeURIComponent(dbName)}/objects/${encodeURIComponent(objectName)}/script?schema=${encodeURIComponent(schema || 'dbo')}`
    ),

  // Dependencies
  getDependencies: (
    connId: string,
    dbName: string,
    objectId: number,
    direction: 'both' | 'up' | 'down' = 'both',
    maxDepth: number = 10
  ) =>
    request<DependencyResponse>(
      `/connections/${connId}/databases/${encodeURIComponent(dbName)}/objects/${objectId}/dependencies?direction=${direction}&maxDepth=${maxDepth}`
    ),

  getDependenciesByName: (
    connId: string,
    dbName: string,
    schema: string,
    name: string,
    direction: 'both' | 'up' | 'down' = 'both',
    maxDepth: number = 10
  ) =>
    request<DependencyResponse>(
      `/connections/${connId}/databases/${encodeURIComponent(dbName)}/dependencies-by-name?schema=${encodeURIComponent(schema)}&name=${encodeURIComponent(name)}&direction=${direction}&maxDepth=${maxDepth}`
    ),
};
