import { useCallback, useMemo, useEffect, useState, useRef } from 'react';
import {
  ReactFlow,
  Controls,
  MiniMap,
  Background,
  BackgroundVariant,
  useNodesState,
  useEdgesState,
  useReactFlow,
  ReactFlowProvider,
  MarkerType,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { DependencyNode, DependencyEdge as DepEdge, DbObjectType } from '@mapdb/shared';
import { applyDagreLayout } from '../../lib/layout';
import { TableNode } from './nodes/TableNode';
import { ViewNode } from './nodes/ViewNode';
import { ProcedureNode } from './nodes/ProcedureNode';
import { FunctionNode } from './nodes/FunctionNode';
import { TriggerNode } from './nodes/TriggerNode';
import { JobStepNode } from './nodes/JobStepNode';
import { Maximize2, Minimize2 } from 'lucide-react';

const nodeTypes = {
  TABLE: TableNode,
  VIEW: ViewNode,
  PROCEDURE: ProcedureNode,
  FUNCTION: FunctionNode,
  TRIGGER: TriggerNode,
  JOB_STEP: JobStepNode,
  PACKAGE: ProcedureNode,
  SYNONYM: TableNode,
  SEQUENCE: TableNode,
};

const typeColors: Record<DbObjectType, string> = {
  TABLE: '#3b82f6',
  VIEW: '#22c55e',
  PROCEDURE: '#f97316',
  FUNCTION: '#a855f7',
  TRIGGER: '#ef4444',
  JOB_STEP: '#06b6d4',
  PACKAGE: '#ec4899',
  SYNONYM: '#78716c',
  SEQUENCE: '#84cc16',
};

interface Props {
  depNodes: DependencyNode[];
  depEdges: DepEdge[];
  rootId?: string;
  viewportResetKey?: string;
  searchTerm?: string;
  onVisibleSearchMatchCountChange?: (count: number) => void;
  onNodeClick?: (node: DependencyNode) => void;
}

function edgeId(source: string, target: string): string {
  return `e::${source}::${target}`;
}

function buildAdjacency(depEdges: DepEdge[]) {
  const children = new Map<string, Set<string>>();
  const parents = new Map<string, Set<string>>();
  for (const e of depEdges) {
    if (!children.has(e.source)) children.set(e.source, new Set());
    children.get(e.source)!.add(e.target);
    if (!parents.has(e.target)) parents.set(e.target, new Set());
    parents.get(e.target)!.add(e.source);
  }
  return { children, parents };
}

function getDescendants(nodeId: string, adj: Map<string, Set<string>>): Set<string> {
  const result = new Set<string>();
  const queue = [nodeId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adj.get(curr);
    if (neighbors) {
      for (const n of neighbors) {
        if (!result.has(n)) {
          result.add(n);
          queue.push(n);
        }
      }
    }
  }
  return result;
}

function computeVisible(
  rootId: string,
  expandedSet: Set<string>,
  depEdges: DepEdge[],
): Set<string> {
  const { children, parents } = buildAdjacency(depEdges);
  const visible = new Set<string>([rootId]);
  const queue = [rootId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (!expandedSet.has(current)) continue;

    const ch = children.get(current);
    if (ch) {
      for (const c of ch) {
        if (!visible.has(c)) { visible.add(c); queue.push(c); }
      }
    }
    const pa = parents.get(current);
    if (pa) {
      for (const p of pa) {
        if (!visible.has(p)) { visible.add(p); queue.push(p); }
      }
    }
  }
  return visible;
}

function DependencyGraphInner({ depNodes, depEdges, rootId, viewportResetKey, searchTerm, onVisibleSearchMatchCountChange, onNodeClick }: Props) {
  const { fitView } = useReactFlow();

  const [expandedSet, setExpandedSet] = useState<Set<string>>(new Set());
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const lastToggledNodeIdRef = useRef<string | null>(null);
  const previousNodePositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  const allNodeIds = useMemo(() => new Set(depNodes.map(n => n.id)), [depNodes]);
  const adjacency = useMemo(() => buildAdjacency(depEdges), [depEdges]);

  // Nodes that have at least one neighbor (for showing +/- even when fully expanded)
  const nodesWithNeighbors = useMemo(() => {
    const result = new Set<string>();
    for (const [n, ch] of adjacency.children) { if (ch.size > 0) result.add(n); }
    for (const [n, pa] of adjacency.parents) { if (pa.size > 0) result.add(n); }
    return result;
  }, [adjacency]);

  // On new data: if small graph expand all, if large start collapsed (only root expanded)
  useEffect(() => {
    if (depNodes.length <= 50) {
      setExpandedSet(new Set(depNodes.map(n => n.id)));
    } else {
      // Start with only root expanded - user expands gradually
      setExpandedSet(new Set(rootId ? [rootId] : []));
    }
    setHighlightedId(null);
  }, [depNodes, rootId]);

  const visibleNodeIds = useMemo(() => {
    if (!rootId) return allNodeIds;
    return computeVisible(rootId, expandedSet, depEdges);
  }, [rootId, expandedSet, depEdges, allNodeIds]);

  // For each visible node, does it have hidden neighbors?
  const hiddenNeighborsSet = useMemo(() => {
    const result = new Set<string>();
    for (const nId of visibleNodeIds) {
      const ch = adjacency.children.get(nId);
      if (ch) { for (const c of ch) { if (!visibleNodeIds.has(c)) { result.add(nId); break; } } }
      if (result.has(nId)) continue;
      const pa = adjacency.parents.get(nId);
      if (pa) { for (const p of pa) { if (!visibleNodeIds.has(p)) { result.add(nId); break; } } }
    }
    return result;
  }, [visibleNodeIds, adjacency]);

  // Highlight: ONLY direct connections of the clicked node (1 level)
  const { connectedNodeIds, connectedEdgeIds } = useMemo(() => {
    if (!highlightedId) return { connectedNodeIds: new Set<string>(), connectedEdgeIds: new Set<string>() };

    const nodeIds = new Set<string>([highlightedId]);
    const eIds = new Set<string>();

    for (const e of depEdges) {
      if (!visibleNodeIds.has(e.source) || !visibleNodeIds.has(e.target)) continue;
      if (e.source === highlightedId || e.target === highlightedId) {
        eIds.add(edgeId(e.source, e.target));
        nodeIds.add(e.source);
        nodeIds.add(e.target);
      }
    }

    return { connectedNodeIds: nodeIds, connectedEdgeIds: eIds };
  }, [highlightedId, depEdges, visibleNodeIds]);

  const isHighlighting = highlightedId !== null;
  const normalizedSearchTerm = searchTerm?.trim().toLowerCase() || '';
  const isSearching = normalizedSearchTerm.length > 0;

  const matchingNodeIds = useMemo(() => {
    if (!isSearching) return new Set<string>();

    const matches = new Set<string>();
    for (const node of depNodes) {
      if (!visibleNodeIds.has(node.id)) continue;

      const searchableText = [
        node.objectName,
        node.schemaName,
        node.database,
        node.objectType,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      if (searchableText.includes(normalizedSearchTerm)) {
        matches.add(node.id);
      }
    }

    return matches;
  }, [depNodes, visibleNodeIds, isSearching, normalizedSearchTerm]);

  useEffect(() => {
    onVisibleSearchMatchCountChange?.(matchingNodeIds.size);
  }, [matchingNodeIds, onVisibleSearchMatchCountChange]);

  // Toggle expand for a specific node
  const toggleExpand = useCallback((nodeId: string) => {
    lastToggledNodeIdRef.current = nodeId;
    setExpandedSet(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        // Collapse: remove this node + all its descendants from expanded
        next.delete(nodeId);
        const downDesc = getDescendants(nodeId, adjacency.children);
        for (const d of downDesc) next.delete(d);
        const upDesc = getDescendants(nodeId, adjacency.parents);
        for (const d of upDesc) { if (d !== rootId) next.delete(d); }
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, [adjacency, rootId]);

  // Build flow nodes and edges
  const { layoutedNodes, layoutedEdges } = useMemo(() => {
    const visibleDepNodes = depNodes.filter(n => visibleNodeIds.has(n.id));
    const visibleDepEdges = depEdges.filter(
      e => visibleNodeIds.has(e.source) && visibleNodeIds.has(e.target)
    );

    const flowNodes: Node[] = visibleDepNodes.map((n) => {
      const isRoot = n.id === rootId;
      const isExpanded = expandedSet.has(n.id);
      const hasHidden = hiddenNeighborsSet.has(n.id);
      const dimmedByConnectionHighlight = isHighlighting && !connectedNodeIds.has(n.id);
      const isSearchMatch = matchingNodeIds.has(n.id);
      const dimmedBySearch = isSearching && !isSearchMatch;
      const dimmed = dimmedByConnectionHighlight || dimmedBySearch;

      return {
        id: n.id,
        type: n.objectType,
        data: {
          label: n.objectName,
          schema: n.schemaName,
          database: n.database,
          objectType: n.objectType,
          isSearchMatch,
          isRoot,
          isExpanded,
          hasHiddenNeighbors: hasHidden,
          hasNeighbors: nodesWithNeighbors.has(n.id),
          onToggle: () => toggleExpand(n.id),
        },
        position: { x: 0, y: 0 },
        className: isRoot ? 'root-node' : undefined,
        style: {
          opacity: dimmed ? (dimmedBySearch ? 0.22 : 0.15) : 1,
          transition: 'opacity 0.2s, box-shadow 0.2s',
          ...(isRoot ? {
            boxShadow: '0 0 30px rgba(234, 179, 8, 0.5), 0 0 60px rgba(234, 179, 8, 0.2)',
            borderRadius: '8px',
            outline: '3px solid #eab308',
            outlineOffset: '3px',
          } : {}),
          ...(highlightedId === n.id && !isRoot ? {
            boxShadow: '0 0 20px rgba(255, 255, 255, 0.4)',
            borderRadius: '8px',
          } : {}),
          ...(isSearchMatch ? {
            boxShadow: '0 0 0 3px rgba(250, 204, 21, 0.92), 0 0 28px rgba(250, 204, 21, 0.45)',
            borderRadius: '10px',
          } : {}),
        },
      };
    });

    const flowEdges: Edge[] = visibleDepEdges.map((e) => {
      const eId = edgeId(e.source, e.target);
      const dimmed = isHighlighting && !connectedEdgeIds.has(eId);
      const highlighted = isHighlighting && connectedEdgeIds.has(eId);
      const connectedToSearchMatch = matchingNodeIds.has(e.source) || matchingNodeIds.has(e.target);

      const baseColor = e.direction === 'references' ? '#4b5563' : '#6b7280';
      const activeColor = e.direction === 'references' ? '#60a5fa' : '#a78bfa';
      const searchColor = '#facc15';

      return {
        id: eId,
        source: e.source,
        target: e.target,
        type: 'smoothstep',
        pathOptions: { borderRadius: 16 },
        animated: highlighted,
        style: {
          stroke: highlighted ? activeColor : (isSearching && connectedToSearchMatch ? searchColor : baseColor),
          strokeWidth: highlighted ? 3 : (isSearching && connectedToSearchMatch ? 2.25 : 1.5),
          strokeDasharray: e.direction === 'referenced_by' ? '6 4' : undefined,
          opacity: dimmed ? 0.06 : (isSearching && !connectedToSearchMatch ? 0.18 : 1),
          transition: 'opacity 0.2s, stroke 0.2s, stroke-width 0.2s',
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: highlighted ? activeColor : (isSearching && connectedToSearchMatch ? searchColor : baseColor),
          width: 16,
          height: 16,
        },
      };
    });

    const laid = applyDagreLayout(flowNodes, flowEdges);

    const anchorNodeId = lastToggledNodeIdRef.current;
    if (anchorNodeId) {
      const previousAnchorPosition = previousNodePositionsRef.current.get(anchorNodeId);
      const nextAnchorNode = laid.find((node) => node.id === anchorNodeId);

      if (previousAnchorPosition && nextAnchorNode) {
        const deltaX = previousAnchorPosition.x - nextAnchorNode.position.x;
        const deltaY = previousAnchorPosition.y - nextAnchorNode.position.y;

        return {
          layoutedNodes: laid.map((node) => ({
            ...node,
            position: {
              x: node.position.x + deltaX,
              y: node.position.y + deltaY,
            },
          })),
          layoutedEdges: flowEdges,
        };
      }
    }

    return { layoutedNodes: laid, layoutedEdges: flowEdges };
  }, [depNodes, depEdges, rootId, visibleNodeIds, expandedSet, hiddenNeighborsSet, nodesWithNeighbors, isHighlighting, highlightedId, connectedNodeIds, connectedEdgeIds, isSearching, matchingNodeIds, toggleExpand]);

  const [nodes, setNodes, onNodesChange] = useNodesState(layoutedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutedEdges);

  const prevVisibleRef = useRef<Set<string>>(visibleNodeIds);
  const prevViewportResetKeyRef = useRef<string>('');
  useEffect(() => {
    const nextViewportResetKey = viewportResetKey || '';
    const shouldResetViewport = nextViewportResetKey !== prevViewportResetKeyRef.current;
    const visibleChanged =
      visibleNodeIds.size !== prevVisibleRef.current.size
      || [...visibleNodeIds].some(id => !prevVisibleRef.current.has(id));

    if (visibleChanged) {
      setNodes(layoutedNodes);
      setEdges(layoutedEdges);
      prevVisibleRef.current = visibleNodeIds;

      if (shouldResetViewport) {
        setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 100);
      }
    } else {
      setNodes(curr => curr.map(n => {
        const updated = layoutedNodes.find(ln => ln.id === n.id);
        return updated ? { ...n, style: updated.style, data: updated.data } : n;
      }));
      setEdges(layoutedEdges);
    }

    prevViewportResetKeyRef.current = nextViewportResetKey;
    previousNodePositionsRef.current = new Map(
      layoutedNodes.map((node) => [node.id, { x: node.position.x, y: node.position.y }])
    );
  }, [layoutedNodes, layoutedEdges, visibleNodeIds, viewportResetKey, setNodes, setEdges, fitView]);

  const handleNodeClick = useCallback(
    (_: any, node: Node) => {
      setHighlightedId(prev => prev === node.id ? null : node.id);
      const depNode = depNodes.find(n => n.id === node.id);
      if (depNode && onNodeClick) onNodeClick(depNode);
    },
    [depNodes, onNodeClick]
  );

  // Double click also toggles expand (in addition to the +/- button)
  const handleNodeDoubleClick = useCallback(
    (_: any, node: Node) => {
      toggleExpand(node.id);
    },
    [toggleExpand]
  );

  const handlePaneClick = useCallback(() => {
    setHighlightedId(null);
  }, []);

  const expandAll = useCallback(() => {
    setExpandedSet(new Set(depNodes.map(n => n.id)));
  }, [depNodes]);

  const collapseAll = useCallback(() => {
    setExpandedSet(new Set(rootId ? [rootId] : []));
  }, [rootId]);

  return (
    <>
      <div className="absolute top-3 right-3 z-10 flex gap-1">
        <button
          onClick={expandAll}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800/90 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300 transition-colors backdrop-blur"
          title="Expandir tudo"
        >
          <Maximize2 size={13} /> Expandir
        </button>
        <button
          onClick={collapseAll}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800/90 hover:bg-gray-700 border border-gray-700 rounded-lg text-xs text-gray-300 transition-colors backdrop-blur"
          title="Retrair tudo"
        >
          <Minimize2 size={13} /> Retrair
        </button>
      </div>

      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onNodeDoubleClick={handleNodeDoubleClick}
        onPaneClick={handlePaneClick}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.05}
        maxZoom={2}
        defaultEdgeOptions={{ type: 'smoothstep' }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#1f2937" />
        <Controls />
        <MiniMap
          nodeColor={(node) => typeColors[(node.data?.objectType as DbObjectType) || 'TABLE']}
          maskColor="rgba(0, 0, 0, 0.7)"
        />
      </ReactFlow>
    </>
  );
}

export function DependencyGraph(props: Props) {
  return (
    <ReactFlowProvider>
      <div className="w-full h-full relative">
        <DependencyGraphInner {...props} />
      </div>
    </ReactFlowProvider>
  );
}
