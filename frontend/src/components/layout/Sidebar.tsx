import { useState, useEffect } from 'react';
import { DbDatabase, DbObject, DbConnection } from '@mapdb/shared';
import { ConnectionForm } from '../connection/ConnectionForm';
import { ObjectSearch } from '../search/ObjectSearch';
import { api } from '../../api/client';
import { ChevronDown, Database, Plus, Trash2, Pencil, Loader2 } from 'lucide-react';

interface Connection {
  id: string;
  name: string;
  server: string;
  defaultDatabase?: string;
}

interface Props {
  onObjectSelect: (connId: string, database: string, obj: DbObject) => void;
}

export function Sidebar({ onObjectSelect }: Props) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [selectedConn, setSelectedConn] = useState<string | null>(null);
  const [databases, setDatabases] = useState<DbDatabase[]>([]);
  const [selectedDb, setSelectedDb] = useState<string | null>(null);
  const [showConnForm, setShowConnForm] = useState(false);
  const [loadingDbs, setLoadingDbs] = useState(false);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [editingConnection, setEditingConnection] = useState<DbConnection | null>(null);
  const [loadingConnectionForm, setLoadingConnectionForm] = useState(false);
  const [connectionFormError, setConnectionFormError] = useState<string | null>(null);

  useEffect(() => {
    api.getConnections().then(setConnections).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedConn) {
      setDatabases([]);
      setSelectedDb(null);
      return;
    }

    const selectedConnection = connections.find((conn) => conn.id === selectedConn);

    setLoadingDbs(true);
    api.getDatabases(selectedConn)
      .then((res) => {
        setDatabases(res.databases);

        if (res.databases.length === 0) {
          setSelectedDb(null);
          return;
        }

        const preferredDatabase = selectedConnection?.defaultDatabase?.trim();
        if (preferredDatabase) {
          const matchingDatabase = res.databases.find((db) => db.name.toLowerCase() === preferredDatabase.toLowerCase());
          if (matchingDatabase) {
            setSelectedDb(matchingDatabase.name);
            return;
          }
        }

        setSelectedDb((currentSelectedDatabase) => {
          const matchingCurrentDatabase = currentSelectedDatabase
            ? res.databases.find((db) => db.name === currentSelectedDatabase)
            : null;

          return matchingCurrentDatabase?.name || res.databases[0].name;
        });
      })
      .catch(() => {
        setDatabases([]);
        setSelectedDb(null);
      })
      .finally(() => setLoadingDbs(false));
  }, [connections, selectedConn]);

  const handleConnected = (connId: string) => {
    setShowConnForm(false);
    setEditingConnectionId(null);
    setEditingConnection(null);
    setConnectionFormError(null);
    api.getConnections().then((conns) => {
      setConnections(conns);
      setSelectedConn(connId);
    });
  };

  const handleCreateClick = () => {
    setEditingConnectionId(null);
    setEditingConnection(null);
    setConnectionFormError(null);
    setShowConnForm((current) => !current || !!editingConnectionId);
  };

  const handleEdit = async (connId: string) => {
    setLoadingConnectionForm(true);
    setConnectionFormError(null);
    try {
      const conn = await api.getConnection(connId);
      setEditingConnectionId(connId);
      setEditingConnection(conn);
      setShowConnForm(true);
    } catch (err: any) {
      setConnectionFormError(err.message || 'Nao foi possivel carregar a conexao.');
    } finally {
      setLoadingConnectionForm(false);
    }
  };

  const handleCancelForm = () => {
    setShowConnForm(false);
    setEditingConnectionId(null);
    setEditingConnection(null);
    setConnectionFormError(null);
  };

  const handleDelete = async (connId: string) => {
    await api.deleteConnection(connId);
    setConnections((prev) => prev.filter((c) => c.id !== connId));
    if (selectedConn === connId) {
      setSelectedConn(null);
    }
  };

  return (
    <div className="w-96 bg-gray-900 border-r border-gray-800 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
            MapDB
          </h1>
          <button
            onClick={handleCreateClick}
            className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
            title="Nova conexao"
          >
            <Plus size={18} />
          </button>
        </div>

        {connectionFormError && (
          <div className="mb-3 rounded-lg border border-red-800 bg-red-900/20 px-3 py-2 text-sm text-red-300">
            {connectionFormError}
          </div>
        )}

        {showConnForm && (
          <div className="mb-3 p-3 bg-gray-800/50 rounded-lg border border-gray-700">
            {loadingConnectionForm ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-gray-400">
                <Loader2 size={16} className="animate-spin" /> Carregando conexao...
              </div>
            ) : (
              <ConnectionForm
                connectionId={editingConnectionId}
                initialConnection={editingConnection}
                onConnected={handleConnected}
                onCancel={handleCancelForm}
              />
            )}
          </div>
        )}

        {/* Connections List */}
        {connections.length > 0 && (
          <div className="space-y-1">
            {connections.map((conn) => (
              <div
                key={conn.id}
                className={`flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                  selectedConn === conn.id
                    ? 'bg-blue-600/20 border border-blue-500/30'
                    : 'hover:bg-gray-800'
                }`}
                onClick={() => setSelectedConn(conn.id)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Database size={14} className="text-blue-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{conn.name}</div>
                    <div className="text-[10px] text-gray-500">
                      {conn.server}
                      {conn.defaultDatabase ? ` • ${conn.defaultDatabase}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); handleEdit(conn.id); }}
                    className="p-1 rounded hover:bg-blue-900/30 text-gray-600 hover:text-blue-400 transition-colors"
                    title="Editar conexao"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(conn.id); }}
                    className="p-1 rounded hover:bg-red-900/30 text-gray-600 hover:text-red-400 transition-colors"
                    title="Excluir conexao"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Database Selector + Search */}
      {selectedConn && (
        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-gray-400 mb-1">Banco de Dados</label>
            <div className="relative">
              <select
                className="w-full appearance-none bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 pr-8 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={selectedDb || ''}
                onChange={(e) => setSelectedDb(e.target.value)}
                disabled={loadingDbs}
              >
                {loadingDbs && <option>Carregando...</option>}
                {databases.map((db) => (
                  <option key={db.name} value={db.name}>
                    {db.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          </div>

          {selectedDb && (
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Buscar Objeto</label>
              <ObjectSearch
                connectionId={selectedConn}
                database={selectedDb}
                onSelect={(obj) => onObjectSelect(selectedConn, selectedDb, obj)}
              />
            </div>
          )}

          {/* Legend */}
          <div className="mt-6 pt-4 border-t border-gray-800">
            <h3 className="text-xs font-medium text-gray-500 mb-2 uppercase tracking-wider">Legenda</h3>
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-table-border"></div>
                <span className="text-gray-400">Tabela</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-view-border"></div>
                <span className="text-gray-400">View</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-procedure-border"></div>
                <span className="text-gray-400">Procedure</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-function-border"></div>
                <span className="text-gray-400">Function</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-trigger-border"></div>
                <span className="text-gray-400">Trigger</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-3 h-3 rounded bg-jobstep-border"></div>
                <span className="text-gray-400">Job Step</span>
              </div>
              <div className="flex items-center gap-2 text-xs mt-3">
                <div className="w-6 h-0.5 bg-gray-500"></div>
                <span className="text-gray-400">Usa (referencia)</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <div className="w-6 h-0.5 bg-gray-500 border-dashed border-t-2 border-gray-500" style={{ borderStyle: 'dashed' }}></div>
                <span className="text-gray-400">Usado por</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {!selectedConn && !showConnForm && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center text-gray-600">
            <Database size={48} className="mx-auto mb-3 opacity-30" />
            <p className="text-sm">Adicione uma conexao SQL Server para comecar</p>
          </div>
        </div>
      )}
    </div>
  );
}
