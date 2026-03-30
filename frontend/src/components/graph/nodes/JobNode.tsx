import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Timer } from 'lucide-react';

function JobNodeComponent({ data }: NodeProps) {
  return (
    <div className="px-4 py-3 rounded-lg border-2 border-job-border bg-job-bg shadow-lg shadow-yellow-500/10 min-w-[180px]">
      <Handle type="target" position={Position.Left} className="!bg-job-border !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <Timer size={16} className="text-job-text flex-shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] font-medium text-job-text/70 uppercase tracking-wider">Job</div>
          <div className="text-sm font-bold text-job-text truncate">{String(data.label ?? '')}</div>
          <div className="text-[10px] text-job-text/60 truncate">
            {data.jobInfo
              ? String(data.jobInfo)
              : `${data.database ? `${String(data.database)}.` : ''}${String(data.schema ?? '')}`}
          </div>
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-job-border !w-3 !h-3" />
    </div>
  );
}

export const JobNode = memo(JobNodeComponent);
