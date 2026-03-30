import { useState, useEffect, useRef } from 'react';
import { DbObject, DbObjectType } from '@mapdb/shared';
import { api } from '../../api/client';
import { Search, Database, Eye, Cog, FunctionSquare, Zap, Play, Package, Link, Hash, Loader2 } from 'lucide-react';

const typeIcons: Record<DbObjectType, typeof Database> = {
  TABLE: Database,
  VIEW: Eye,
  PROCEDURE: Cog,
  FUNCTION: FunctionSquare,
  TRIGGER: Zap,
  JOB_STEP: Play,
  PACKAGE: Package,
  SYNONYM: Link,
  SEQUENCE: Hash,
};

const typeColors: Record<DbObjectType, string> = {
  TABLE: 'text-blue-400',
  VIEW: 'text-green-400',
  PROCEDURE: 'text-orange-400',
  FUNCTION: 'text-purple-400',
  TRIGGER: 'text-red-400',
  JOB_STEP: 'text-cyan-400',
  PACKAGE: 'text-pink-400',
  SYNONYM: 'text-stone-400',
  SEQUENCE: 'text-lime-400',
};

interface Props {
  connectionId: string;
  database: string;
  onSelect: (obj: DbObject) => void;
}

export function ObjectSearch({ connectionId, database, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<DbObject[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.searchObjects(connectionId, database, query);
        setResults(res.objects);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
  }, [query, connectionId, database]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          className="w-full bg-gray-800 border border-gray-700 rounded-lg pl-9 pr-9 py-2.5 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-500"
          placeholder="Buscar tabela, view, procedure..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {loading && (
          <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 animate-spin" />
        )}
      </div>

      {open && results.length > 0 && (
        <div className="absolute z-50 w-full min-w-[350px] mt-1 bg-gray-800 border border-gray-700 rounded-lg shadow-xl max-h-80 overflow-y-auto">
          {results.map((obj) => {
            const Icon = typeIcons[obj.objectType];
            return (
              <button
                key={`${obj.schemaName}.${obj.objectName}`}
                className="w-full flex items-center gap-2 px-3 py-2 hover:bg-gray-700/50 transition-colors text-left"
                onClick={() => {
                  onSelect(obj);
                  setOpen(false);
                  setQuery(`${obj.schemaName}.${obj.objectName}`);
                }}
              >
                <Icon size={14} className={`${typeColors[obj.objectType]} flex-shrink-0`} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-gray-100 break-all">
                    {obj.schemaName}.{obj.objectName}
                  </div>
                  <div className="text-[10px] text-gray-500">{obj.objectType}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
