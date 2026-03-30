import { memo } from 'react';
import { Plus, Minus } from 'lucide-react';

interface Props {
  hasHiddenNeighbors: boolean;
  isExpanded: boolean;
  hasNeighbors: boolean;
  onToggle?: () => void;
}

function ExpandIndicatorComponent({ hasHiddenNeighbors, isExpanded, hasNeighbors, onToggle }: Props) {
  // Show + when there are hidden neighbors to reveal
  // Show - when expanded and has neighbors that could be hidden
  // Show nothing if this node has no neighbors at all
  if (!hasNeighbors) return null;
  if (!hasHiddenNeighbors && !isExpanded) return null;

  return (
    <div
      className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gray-700 border border-gray-500 flex items-center justify-center cursor-pointer hover:bg-gray-600 hover:border-gray-400 transition-colors z-10"
      title={hasHiddenNeighbors ? 'Expandir' : 'Retrair'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle?.();
      }}
    >
      {hasHiddenNeighbors
        ? <Plus size={10} className="text-gray-300" />
        : <Minus size={10} className="text-gray-300" />
      }
    </div>
  );
}

export const ExpandIndicator = memo(ExpandIndicatorComponent);
