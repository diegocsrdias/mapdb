import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Eye } from 'lucide-react';
import { ExpandIndicator } from '../ExpandIndicator';

function ViewNodeComponent({ data }: NodeProps) {
  return (
    <div className="relative px-4 py-3 rounded-lg border-2 border-view-border bg-view-bg shadow-lg shadow-green-500/10 min-w-[180px]">
      <Handle type="target" position={Position.Left} className="!bg-view-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Eye size={16} className="text-view-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-view-text/70 uppercase tracking-wider">View</div>
          <div className="text-sm font-bold text-view-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-view-text/60 truncate">
            {data.database ? `${String(data.database)}.` : ''}{String(data.schema ?? '')}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-view-border !w-3 !h-3" />
      <ExpandIndicator
        hasHiddenNeighbors={!!data.hasHiddenNeighbors}
        isExpanded={!!data.isExpanded}
        hasNeighbors={!!data.hasNeighbors}
        onToggle={data.onToggle as (() => void) | undefined}
      />
    </div>
  );
}

export const ViewNode = memo(ViewNodeComponent);
