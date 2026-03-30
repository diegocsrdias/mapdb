import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Play } from 'lucide-react';
import { ExpandIndicator } from '../ExpandIndicator';

function JobStepNodeComponent({ data }: NodeProps) {
  return (
    <div className="relative px-4 py-3 rounded-lg border-2 border-dashed border-jobstep-border bg-jobstep-bg shadow-lg shadow-cyan-500/10 min-w-[200px]">
      <Handle type="target" position={Position.Left} className="!bg-jobstep-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Play size={16} className="text-jobstep-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-jobstep-text/70 uppercase tracking-wider">Job Step</div>
          <div className="text-sm font-bold text-jobstep-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-jobstep-text/60 truncate">
            {String(data.schema ?? '')}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-jobstep-border !w-3 !h-3" />
      <ExpandIndicator
        hasHiddenNeighbors={!!data.hasHiddenNeighbors}
        isExpanded={!!data.isExpanded}
        hasNeighbors={!!data.hasNeighbors}
        onToggle={data.onToggle as (() => void) | undefined}
      />
    </div>
  );
}

export const JobStepNode = memo(JobStepNodeComponent);
