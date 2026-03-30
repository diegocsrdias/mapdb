import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Cog } from 'lucide-react';
import { ExpandIndicator } from '../ExpandIndicator';

function ProcedureNodeComponent({ data }: NodeProps) {
  return (
    <div className="relative px-4 py-3 rounded-lg border-2 border-procedure-border bg-procedure-bg shadow-lg shadow-orange-500/10 min-w-[180px]">
      <Handle type="target" position={Position.Left} className="!bg-procedure-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Cog size={16} className="text-procedure-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-procedure-text/70 uppercase tracking-wider">Procedure</div>
          <div className="text-sm font-bold text-procedure-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-procedure-text/60 truncate">
            {data.database ? `${String(data.database)}.` : ''}{String(data.schema ?? '')}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-procedure-border !w-3 !h-3" />
      <ExpandIndicator
        hasHiddenNeighbors={!!data.hasHiddenNeighbors}
        isExpanded={!!data.isExpanded}
        hasNeighbors={!!data.hasNeighbors}
        onToggle={data.onToggle as (() => void) | undefined}
      />
    </div>
  );
}

export const ProcedureNode = memo(ProcedureNodeComponent);
