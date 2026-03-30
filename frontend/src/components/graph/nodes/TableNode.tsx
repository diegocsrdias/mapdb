import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Database } from 'lucide-react';
import { ExpandIndicator } from '../ExpandIndicator';

function TableNodeComponent({ data }: NodeProps) {
  return (
    <div className="relative px-4 py-3 rounded-lg border-2 border-table-border bg-table-bg shadow-lg shadow-blue-500/10 min-w-[180px]">
      <Handle type="target" position={Position.Left} className="!bg-table-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Database size={16} className="text-table-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-table-text/70 uppercase tracking-wider">Table</div>
          <div className="text-sm font-bold text-table-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-table-text/60 truncate">
            {data.database ? `${String(data.database)}.` : ''}{String(data.schema ?? '')}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-table-border !w-3 !h-3" />
      <ExpandIndicator
        hasHiddenNeighbors={!!data.hasHiddenNeighbors}
        isExpanded={!!data.isExpanded}
        hasNeighbors={!!data.hasNeighbors}
        onToggle={data.onToggle as (() => void) | undefined}
      />
    </div>
  );
}

export const TableNode = memo(TableNodeComponent);
