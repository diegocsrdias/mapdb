import { useEffect, useState } from 'react';
import { CreateConnectionRequest, DatabaseEngine, DbConnection } from '@mapdb/shared';
import { api } from '../../api/client';
import { Database, Loader2, Check, X } from 'lucide-react';

interface Props {
  connectionId?: string | null;
  initialConnection?: DbConnection | null;
  onConnected: (connId: string) => void;
  onCancel?: () => void;
}

function createEmptyForm(): CreateConnectionRequest {
  return {
    name: '',
    engine: 'sqlserver',
    server: 'localhost',
    port: 1433,
    authenticationType: 'sql',
    user: 'sa',
    password: '',
    encrypt: false,
    trustServerCertificate: true,
  };
}

function createFormFromConnection(connection?: DbConnection | null): CreateConnectionRequest {
  if (!connection) {
    return createEmptyForm();
  }

  return {
    name: connection.name,
    engine: connection.engine,
    server: connection.server,
    defaultDatabase: connection.defaultDatabase || '',
    port: connection.port,
    authenticationType: connection.authenticationType,
    user: connection.user || '',
    password: '',
    encrypt: connection.encrypt,
    trustServerCertificate: connection.trustServerCertificate,
    serviceName: connection.serviceName || '',
    sid: connection.sid || '',
  };
}

export function ConnectionForm({ connectionId, initialConnection, onConnected, onCancel }: Props) {
  const [form, setForm] = useState<CreateConnectionRequest>(createFormFromConnection(initialConnection));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setForm(createFormFromConnection(initialConnection));
    setError(null);
  }, [initialConnection]);

  const isOracle = form.engine === 'oracle';
  const isEditing = !!connectionId;

  const handleEngineChange = (engine: DatabaseEngine) => {
    setForm({
      ...form,
      engine,
      port: engine === 'oracle' ? 1521 : 1433,
      user: engine === 'oracle' ? '' : 'sa',
      authenticationType: 'sql',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const conn = connectionId
        ? await api.updateConnection(connectionId, form)
        : await api.createConnection(form);
      await api.testConnection(conn.id);
      onConnected(conn.id);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-500';
  const labelClass = 'block text-xs font-medium text-gray-400 mb-1';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <Database className="text-blue-400" size={20} />
        <h2 className="text-lg font-semibold">Nova Conexao</h2>
      </div>

      {/* Engine selector */}
      <div>
        <label className={labelClass}>Tipo de Banco</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleEngineChange('sqlserver')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
              !isOracle
                ? 'bg-blue-600/20 border-blue-500 text-blue-400'
                : 'bg-gray-800 border-gray-700 text-gray-500 hover:border-gray-600'
            }`}
          >
            SQL Server
          </button>
          <button
            type="button"
            onClick={() => handleEngineChange('oracle')}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors border ${
              isOracle
                ? 'bg-orange-600/20 border-orange-500 text-orange-400'
                : 'bg-gray-800 border-gray-700 text-gray-500 hover:border-gray-600'
            }`}
          >
            Oracle
          </button>
        </div>
      </div>

      <div>
        <label className={labelClass}>Nome da Conexao</label>
        <input
          className={inputClass}
          placeholder={isOracle ? 'Meu Oracle' : 'Meu SQL Server'}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
      </div>

      <div>
        <label className={labelClass}>{isOracle ? 'Schema Padrao' : 'Banco Padrao'}</label>
        <input
          className={inputClass}
          placeholder={isOracle ? 'Ex: TASY' : 'Ex: master'}
          value={form.defaultDatabase || ''}
          onChange={(e) => setForm({ ...form, defaultDatabase: e.target.value })}
        />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <label className={labelClass}>Servidor</label>
          <input
            className={inputClass}
            placeholder={isOracle ? '192.168.1.100' : 'localhost'}
            value={form.server}
            onChange={(e) => setForm({ ...form, server: e.target.value })}
            required
          />
        </div>
        <div>
          <label className={labelClass}>Porta</label>
          <input
            className={inputClass}
            type="number"
            value={form.port}
            onChange={(e) => setForm({ ...form, port: parseInt(e.target.value) })}
          />
        </div>
      </div>

      {/* Oracle-specific: Service Name or SID */}
      {isOracle && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Service Name</label>
            <input
              className={inputClass}
              placeholder="ORCL"
              value={form.serviceName || ''}
              onChange={(e) => setForm({ ...form, serviceName: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>SID (alternativo)</label>
            <input
              className={inputClass}
              placeholder=""
              value={form.sid || ''}
              onChange={(e) => setForm({ ...form, sid: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Auth - only show for SQL Server, Oracle always uses user/pass */}
      {!isOracle && (
        <div>
          <label className={labelClass}>Autenticacao</label>
          <select
            className={inputClass}
            value={form.authenticationType}
            onChange={(e) => setForm({ ...form, authenticationType: e.target.value as 'sql' | 'windows' })}
          >
            <option value="sql">SQL Server</option>
            <option value="windows">Windows</option>
          </select>
        </div>
      )}

      {(isOracle || form.authenticationType === 'sql') && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Usuario</label>
            <input
              className={inputClass}
              placeholder={isOracle ? 'SYSTEM' : 'sa'}
              value={form.user}
              onChange={(e) => setForm({ ...form, user: e.target.value })}
            />
          </div>
          <div>
            <label className={labelClass}>Senha</label>
            <input
              className={inputClass}
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            {isEditing && (
              <p className="mt-1 text-[11px] text-gray-500">Deixe em branco para manter a senha atual.</p>
            )}
          </div>
        </div>
      )}

      {/* SQL Server specific options */}
      {!isOracle && (
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={form.trustServerCertificate}
              onChange={(e) => setForm({ ...form, trustServerCertificate: e.target.checked })}
              className="rounded bg-gray-800 border-gray-600"
            />
            Trust Certificate
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={form.encrypt}
              onChange={(e) => setForm({ ...form, encrypt: e.target.checked })}
              className="rounded bg-gray-800 border-gray-600"
            />
            Encrypt
          </label>
        </div>
      )}

      {error && (
        <div className="bg-red-900/30 border border-red-800 rounded-lg px-3 py-2 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={loading}
          className={`flex-1 flex items-center justify-center gap-2 ${
            isOracle ? 'bg-orange-600 hover:bg-orange-700 disabled:bg-orange-600/50' : 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-600/50'
          } text-white rounded-lg px-4 py-2 text-sm font-medium transition-colors`}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          {loading ? (isEditing ? 'Salvando...' : 'Conectando...') : (isEditing ? 'Salvar Alteracoes' : 'Conectar')}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg px-4 py-2 text-sm font-medium transition-colors"
          >
            <X size={16} />
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
