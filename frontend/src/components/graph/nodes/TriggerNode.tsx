import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Zap } from 'lucide-react';
import { ExpandIndicator } from '../ExpandIndicator';

function TriggerNodeComponent({ data }: NodeProps) {
  return (
    <div className="relative px-4 py-3 rounded-lg border-2 border-trigger-border bg-trigger-bg shadow-lg shadow-red-500/10 min-w-[180px]">
      <Handle type="target" position={Position.Left} className="!bg-trigger-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Zap size={16} className="text-trigger-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-trigger-text/70 uppercase tracking-wider">Trigger</div>
          <div className="text-sm font-bold text-trigger-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-trigger-text/60 truncate">
            {data.database ? `${String(data.database)}.` : ''}{String(data.schema ?? '')}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-trigger-border !w-3 !h-3" />
      <ExpandIndicator
        hasHiddenNeighbors={!!data.hasHiddenNeighbors}
        isExpanded={!!data.isExpanded}
        hasNeighbors={!!data.hasNeighbors}
        onToggle={data.onToggle as (() => void) | undefined}
      />
    </div>
  );
}

export const TriggerNode = memo(TriggerNodeComponent);
