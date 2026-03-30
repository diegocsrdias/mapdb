import { useState, useCallback, useMemo } from 'react';
import { DbObject, DbObjectType, DependencyNode, DependencyEdge } from '@mapdb/shared';
import { Sidebar } from './components/layout/Sidebar';
import { DependencyGraph } from './components/graph/DependencyGraph';
import { api } from './api/client';
import { Loader2, ArrowDownUp, ArrowDown, ArrowUp, RotateCcw, Map, Code, Copy, Check, X, Filter, Search } from 'lucide-react';
import { SqlViewer } from './components/script/SqlViewer';

const SCRIPTABLE_TYPES = new Set(['VIEW', 'PROCEDURE', 'FUNCTION', 'PACKAGE']);
const DEFAULT_MAX_DEPTH = 10;

const ALL_FILTER_TYPES: { type: DbObjectType; label: string; color: string }[] = [
  { type: 'TABLE', label: 'Tables', color: 'bg-blue-500' },
  { type: 'VIEW', label: 'Views', color: 'bg-green-500' },
  { type: 'PROCEDURE', label: 'Procedures', color: 'bg-orange-500' },
  { type: 'FUNCTION', label: 'Functions', color: 'bg-purple-500' },
  { type: 'TRIGGER', label: 'Triggers', color: 'bg-red-500' },
  { type: 'JOB_STEP', label: 'Job Steps', color: 'bg-cyan-500' },
  { type: 'PACKAGE', label: 'Packages', color: 'bg-pink-500' },
  { type: 'SYNONYM', label: 'Synonyms', color: 'bg-stone-500' },
  { type: 'SEQUENCE', label: 'Sequences', color: 'bg-lime-500' },
];

export default function App() {
  const [depNodes, setDepNodes] = useState<DependencyNode[]>([]);
  const [depEdges, setDepEdges] = useState<DependencyEdge[]>([]);
  const [rootId, setRootId] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedObject, setSelectedObject] = useState<DbObject | null>(null);
  const [direction, setDirection] = useState<'both' | 'up' | 'down'>('both');
  const [currentConn, setCurrentConn] = useState<string>('');
  const [currentDb, setCurrentDb] = useState<string>('');
  const [selectedNode, setSelectedNode] = useState<DependencyNode | null>(null);

  // Type filters (all enabled by default)
  const [enabledTypes, setEnabledTypes] = useState<Set<DbObjectType>>(
    new Set(ALL_FILTER_TYPES.map(t => t.type))
  );
  const [showFilters, setShowFilters] = useState(false);
  const [mapSearchTerm, setMapSearchTerm] = useState('');
  const [visibleSearchMatchCount, setVisibleSearchMatchCount] = useState(0);

  // Which types actually exist in the current data?
  const presentTypes = useMemo(() => {
    const types = new Set<DbObjectType>();
    for (const n of depNodes) types.add(n.objectType);
    return types;
  }, [depNodes]);

  // Filtered nodes/edges: root always visible, filter rest by type
  const { filteredNodes, filteredEdges } = useMemo(() => {
    const visibleNodes = depNodes.filter(
      n => n.id === rootId || enabledTypes.has(n.objectType)
    );
    const visibleIds = new Set(visibleNodes.map(n => n.id));
    const visibleEdges = depEdges.filter(
      e => visibleIds.has(e.source) && visibleIds.has(e.target)
    );
    return { filteredNodes: visibleNodes, filteredEdges: visibleEdges };
  }, [depNodes, depEdges, enabledTypes, rootId]);

  const viewportResetKey = useMemo(() => {
    const selectedObjectKey = selectedObject
      ? `${selectedObject.database || currentDb}|${selectedObject.schemaName}|${selectedObject.objectName}|${selectedObject.objectId}`
      : 'no-object';

    return [
      currentConn || 'no-conn',
      currentDb || 'no-db',
      selectedObjectKey,
      direction,
      DEFAULT_MAX_DEPTH,
      depNodes.map((node) => node.id).join(','),
      depEdges.map((edge) => `${edge.source}->${edge.target}`).join(','),
    ].join('|');
  }, [currentConn, currentDb, selectedObject, direction, depNodes, depEdges]);

  const toggleType = useCallback((type: DbObjectType) => {
    setEnabledTypes(prev => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }, []);

  // Script panel
  const [scriptVisible, setScriptVisible] = useState(false);
  const [scriptContent, setScriptContent] = useState('');
  const [scriptLoading, setScriptLoading] = useState(false);
  const [scriptError, setScriptError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const resetWorkspaceState = useCallback(() => {
    setDepNodes([]);
    setDepEdges([]);
    setRootId(undefined);
    setError(null);
    setSelectedObject(null);
    setCurrentConn('');
    setCurrentDb('');
    setSelectedNode(null);
    setScriptVisible(false);
    setScriptContent('');
    setScriptError(null);
    setMapSearchTerm('');
    setVisibleSearchMatchCount(0);
  }, []);

  const loadDependencies = useCallback(
    async (connId: string, database: string, obj: DbObject, dir?: 'both' | 'up' | 'down') => {
      setLoading(true);
      setError(null);
      setCurrentConn(connId);
      setCurrentDb(database);
      setSelectedNode(null);
      setScriptVisible(false);
      try {
        const tree = await api.getDependencies(connId, database, obj.objectId, dir || direction, DEFAULT_MAX_DEPTH);
        setDepNodes(tree.nodes);
        setDepEdges(tree.edges);
        const rootNode = tree.nodes.find(n => n.depth === 0);
        setRootId(rootNode?.id ?? tree.nodes[0]?.id);
        setSelectedObject(obj);
      } catch (err: any) {
        setError(err.message);
        setDepNodes([]);
        setDepEdges([]);
      } finally {
        setLoading(false);
      }
    },
    [direction]
  );

  const handleObjectSelect = useCallback(
    (connId: string, database: string, obj: DbObject) => {
      loadDependencies(connId, database, obj);
    },
    [loadDependencies]
  );

  const handleDirectionChange = (dir: 'both' | 'up' | 'down') => {
    setDirection(dir);
    if (selectedObject && currentConn && currentDb) {
      loadDependencies(currentConn, currentDb, selectedObject, dir);
    }
  };

  const handleNodeClick = useCallback(
    (node: DependencyNode) => {
      setSelectedNode(node);
    },
    []
  );

  const handleNodeDoubleExplore = useCallback(
    async (node: DependencyNode) => {
      if (!currentConn || !node.database) return;

      setLoading(true);
      setError(null);
      setSelectedNode(null);
      setScriptVisible(false);

      try {
        let tree;
        if (node.objectId && node.objectId !== 0) {
          tree = await api.getDependencies(currentConn, node.database, node.objectId, direction, DEFAULT_MAX_DEPTH);
        } else {
          // Cross-database node: resolve by name
          tree = await api.getDependenciesByName(currentConn, node.database, node.schemaName, node.objectName, direction, DEFAULT_MAX_DEPTH);
        }
        setDepNodes(tree.nodes);
        setDepEdges(tree.edges);
        const rootNode = tree.nodes.find(n => n.depth === 0);
        setRootId(rootNode?.id ?? tree.nodes[0]?.id);
        setCurrentDb(node.database);
        setSelectedObject({
          objectId: node.objectId,
          schemaName: node.schemaName,
          objectName: node.objectName,
          objectType: node.objectType,
          typeDesc: node.objectType,
          createDate: '',
          modifyDate: '',
          database: node.database,
        });
      } catch (err: any) {
        setError(err.message);
        setDepNodes([]);
        setDepEdges([]);
      } finally {
        setLoading(false);
      }
    },
    [currentConn, direction]
  );

  const handleViewScript = useCallback(async (node: DependencyNode) => {
    if (!currentConn || !node.database) return;
    setScriptLoading(true);
    setScriptError(null);
    setScriptVisible(true);
    setScriptContent('');
    try {
      const res = await api.getScript(currentConn, node.database, node.objectName, node.schemaName);
      setScriptContent(res.script || '-- Script vazio');
    } catch (err: any) {
      setScriptError(err.message);
    } finally {
      setScriptLoading(false);
    }
  }, [currentConn]);

  const handleCopyScript = useCallback(() => {
    navigator.clipboard.writeText(scriptContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [scriptContent]);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar onObjectSelect={handleObjectSelect} />

      <div className="flex-1 flex flex-col">
        {/* Toolbar - always visible */}
        <div className="bg-gray-900/80 backdrop-blur border-b border-gray-800 px-4 py-2 flex items-center gap-3 flex-wrap relative z-50">
          {selectedObject && (
            <>
              <div className="text-sm">
                <span className="text-gray-500">Mapeando: </span>
                <span className="font-semibold text-yellow-400">
                  {selectedObject.schemaName}.{selectedObject.objectName}
                </span>
                <span className="text-gray-600 ml-2">({selectedObject.objectType})</span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleDirectionChange('both')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    direction === 'both' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  <ArrowDownUp size={14} className="inline mr-1" /> Ambos
                </button>
                <button
                  onClick={() => handleDirectionChange('down')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    direction === 'down' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  <ArrowDown size={14} className="inline mr-1" /> Usa
                </button>
                <button
                  onClick={() => handleDirectionChange('up')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    direction === 'up' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                  }`}
                >
                  <ArrowUp size={14} className="inline mr-1" /> Usado por
                </button>
              </div>

              <button
                onClick={() => selectedObject && loadDependencies(currentConn, currentDb, selectedObject)}
                className="p-1.5 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
                title="Recarregar"
              >
                <RotateCcw size={16} />
              </button>

              <div className="text-xs text-gray-600">
                {filteredNodes.length}/{depNodes.length} objetos
              </div>
            </>
          )}

          {/* Type filter - always visible */}
          <div className="relative ml-auto flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-950/70 px-3 py-1.5 text-xs text-gray-300 flex-1 min-w-[180px] max-w-[320px]">
              <Search size={13} className="text-yellow-400" />
              <input
                value={mapSearchTerm}
                onChange={(event) => setMapSearchTerm(event.target.value)}
                placeholder="Buscar no mapa..."
                className="w-full bg-transparent text-xs text-gray-100 outline-none placeholder:text-gray-500"
              />
              {mapSearchTerm && (
                <>
                  <span className="rounded bg-yellow-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-yellow-300">
                    {visibleSearchMatchCount}
                  </span>
                  <button
                    onClick={() => setMapSearchTerm('')}
                    className="rounded p-0.5 text-gray-500 transition hover:bg-gray-800 hover:text-gray-200"
                    title="Limpar busca"
                  >
                    <X size={12} />
                  </button>
                </>
              )}
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                showFilters ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              <Filter size={13} /> Filtros
              {presentTypes.size > 0 && enabledTypes.size < presentTypes.size && (
                <span className="ml-1 px-1.5 py-0.5 bg-yellow-500 text-black rounded-full text-[10px] font-bold">
                  {enabledTypes.size}
                </span>
              )}
            </button>
            {showFilters && (
              <div className="absolute top-full right-0 mt-1 bg-gray-800 border border-gray-700 rounded-lg shadow-2xl p-3 z-[100] min-w-[180px]">
                {presentTypes.size > 0 ? (
                  ALL_FILTER_TYPES.filter(t => presentTypes.has(t.type)).map(({ type, label, color }) => (
                    <label key={type} className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-700/50 px-1 rounded">
                      <input
                        type="checkbox"
                        checked={enabledTypes.has(type)}
                        onChange={() => toggleType(type)}
                        className="rounded bg-gray-700 border-gray-600"
                      />
                      <span className={`w-2.5 h-2.5 rounded-sm ${color}`} />
                      <span className="text-xs text-gray-300">{label}</span>
                    </label>
                  ))
                ) : (
                  ALL_FILTER_TYPES.map(({ type, label, color }) => (
                    <label key={type} className="flex items-center gap-2 py-1 cursor-pointer hover:bg-gray-700/50 px-1 rounded">
                      <input
                        type="checkbox"
                        checked={enabledTypes.has(type)}
                        onChange={() => toggleType(type)}
                        className="rounded bg-gray-700 border-gray-600"
                      />
                      <span className={`w-2.5 h-2.5 rounded-sm ${color}`} />
                      <span className="text-xs text-gray-300">{label}</span>
                    </label>
                  ))
                )}
                <div className="flex gap-2 mt-2 pt-2 border-t border-gray-700">
                  <button
                    onClick={() => setEnabledTypes(new Set(ALL_FILTER_TYPES.map(t => t.type)))}
                    className="text-[10px] text-blue-400 hover:text-blue-300"
                  >
                    Todos
                  </button>
                  <button
                    onClick={() => setEnabledTypes(new Set())}
                    className="text-[10px] text-gray-500 hover:text-gray-400"
                  >
                    Nenhum
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Graph Area */}
        <div className="flex-1 min-h-0 relative flex">
          <div className="flex-1 min-h-0 relative">
            {loading && (
              <div className="absolute inset-0 bg-gray-950/80 backdrop-blur-sm flex items-center justify-center z-50">
                <div className="flex flex-col items-center gap-3">
                  <Loader2 size={40} className="animate-spin text-blue-500" />
                  <p className="text-sm text-gray-400">Varrendo todos os bancos e mapeando dependencias...</p>
                </div>
              </div>
            )}

            {error && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-red-900/80 border border-red-800 rounded-lg px-4 py-2 text-sm text-red-200">
                {error}
              </div>
            )}

            {filteredNodes.length > 0 ? (
              <DependencyGraph
                depNodes={filteredNodes}
                depEdges={filteredEdges}
                rootId={rootId}
                viewportResetKey={viewportResetKey}
                searchTerm={mapSearchTerm}
                onVisibleSearchMatchCountChange={setVisibleSearchMatchCount}
                onNodeClick={handleNodeClick}
              />
            ) : (
              !loading && (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <Map size={80} className="mx-auto mb-4 text-gray-800" />
                    <h2 className="text-xl font-semibold text-gray-600 mb-2">MapDB</h2>
                    <p className="text-sm text-gray-700 max-w-md">
                      Conecte-se a um SQL Server, escolha um banco de dados e busque um objeto para visualizar suas dependencias.
                    </p>
                  </div>
                </div>
              )
            )}
          </div>

          {/* Script Panel (side panel) */}
          {scriptVisible && (
            <div className="w-[550px] min-w-[550px] bg-gray-900 border-l border-gray-800 flex flex-col h-full overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 border-b border-gray-800 flex-shrink-0">
                <span className="text-xs font-medium text-gray-400 truncate">
                  Script: {selectedNode?.database}.{selectedNode?.schemaName}.{selectedNode?.objectName}
                </span>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={handleCopyScript}
                    disabled={!scriptContent || !!scriptError}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-colors disabled:opacity-30"
                    title="Copiar"
                  >
                    {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    {copied ? 'Copiado!' : 'Copiar'}
                  </button>
                  <button
                    onClick={() => setScriptVisible(false)}
                    className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto min-h-0 p-4">
                {scriptLoading && (
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <Loader2 size={14} className="animate-spin" /> Carregando script...
                  </div>
                )}
                {scriptError && (
                  <div className="text-sm text-red-400">{scriptError}</div>
                )}
                {scriptContent && !scriptLoading && (
                  <SqlViewer script={scriptContent} />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Detail Panel */}
        {selectedNode && (
          <div className="bg-gray-900 border-t border-gray-800 px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-500 uppercase tracking-wider">{selectedNode.objectType}</span>
                <h3 className="text-sm font-semibold">
                  {selectedNode.database}.{selectedNode.schemaName}.{selectedNode.objectName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {SCRIPTABLE_TYPES.has(selectedNode.objectType) && (
                  <button
                    onClick={() => handleViewScript(selectedNode)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 rounded-lg text-xs font-medium transition-colors"
                  >
                    <Code size={13} /> Ver Script
                  </button>
                )}
                <button
                  onClick={() => handleNodeDoubleExplore(selectedNode)}
                  className="px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 rounded-lg text-xs font-medium transition-colors"
                >
                  Explorar este objeto
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
