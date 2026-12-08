'use client';

import React, { useMemo, useState } from 'react';
import { AlertOctagon, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import type { EvolutionGraphEdge, EvolutionGraphNode } from '@/types/semanticDiff';
import { HorizontalScrollContainer } from '@/components/ui/horizontal-scroll-container';

interface CodeEvolutionGraphProps {
    nodes: EvolutionGraphNode[];
    edges: EvolutionGraphEdge[];
    onSelectSymbol?: (symbolLabel: string) => void;
}

export default function CodeEvolutionGraph({
    nodes,
    edges,
    onSelectSymbol,
}: CodeEvolutionGraphProps) {
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

    const { beforeNodes, afterNodes, positions, svgHeight } = useMemo(() => {
        const before = nodes.filter((n) => n.id.startsWith('before:'));
        const after = nodes.filter((n) => n.id.startsWith('after:'));
        const posMap = new Map<string, { x: number; y: number }>();

        const rowHeight = 76;
        const topOffset = 44;

        before.forEach((n, idx) => {
            posMap.set(n.id, { x: 140, y: topOffset + idx * rowHeight });
        });
        after.forEach((n, idx) => {
            posMap.set(n.id, { x: 470, y: topOffset + idx * rowHeight });
        });

        const rows = Math.max(1, before.length, after.length);
        return {
            beforeNodes: before,
            afterNodes: after,
            positions: posMap,
            svgHeight: Math.max(220, rows * rowHeight + 64),
        };
    }, [nodes]);

    const selectedNode = useMemo(
        () => nodes.find((n) => n.id === selectedNodeId) || null,
        [nodes, selectedNodeId]
    );

    if (nodes.length === 0) {
        return (
            <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4 text-xs text-slate-400">
                No CST symbol transitions detected in this diff.
            </div>
        );
    }

    return (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-cyan-300">
                    Interactive CST Code Evolution Graph
                </span>
                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1 text-rose-400">
                        <AlertOctagon className="h-3.5 w-3.5" /> Regression Risk
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Safe Semantic
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                        <Sparkles className="h-3.5 w-3.5" /> Cosmetic Only
                    </span>
                </div>
            </div>

            <HorizontalScrollContainer
                ariaLabel="Interactive CST Code Evolution Graph"
                scrollClassName="rounded-lg border border-slate-800/80 bg-slate-950"
            >
                <svg viewBox={`0 0 620 ${svgHeight}`} preserveAspectRatio="xMidYMid meet" className="w-full h-auto min-w-[460px] sm:min-w-[540px]">
                    <defs>
                        <marker
                            id="arrow-safe"
                            markerWidth="8"
                            markerHeight="8"
                            refX="7"
                            refY="3"
                            orient="auto"
                        >
                            <path d="M0,0 L0,6 L7,3 z" fill="#38bdf8" />
                        </marker>
                        <marker
                            id="arrow-risk"
                            markerWidth="8"
                            markerHeight="8"
                            refX="7"
                            refY="3"
                            orient="auto"
                        >
                            <path d="M0,0 L0,6 L7,3 z" fill="#f43f5e" />
                        </marker>
                    </defs>

                    <text x="140" y="22" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="600">
                        BASE CST SNAPSHOT (v1)
                    </text>
                    <text x="470" y="22" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="600">
                        HEAD CST SNAPSHOT (v2)
                    </text>

                    {/* Transition edges */}
                    {edges.map((edge) => {
                        const p1 = positions.get(edge.source);
                        const p2 = positions.get(edge.target);
                        if (!p1 || !p2) return null;

                        const x1 = p1.x + 102;
                        const y1 = p1.y;
                        const x2 = p2.x - 106;
                        const y2 = p2.y;
                        const midX = (x1 + x2) / 2;

                        return (
                            <g key={edge.id}>
                                <path
                                    d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                                    fill="none"
                                    stroke={edge.isRegressionPath ? '#f43f5e' : '#38bdf8'}
                                    strokeWidth={edge.isRegressionPath ? 2.4 : 1.5}
                                    strokeDasharray={edge.isRegressionPath ? '5 3' : undefined}
                                    markerEnd={edge.isRegressionPath ? 'url(#arrow-risk)' : 'url(#arrow-safe)'}
                                />
                            </g>
                        );
                    })}

                    {/* Before & After CST Nodes */}
                    {[...beforeNodes, ...afterNodes].map((node) => {
                        const pos = positions.get(node.id);
                        if (!pos) return null;

                        const isSelected = selectedNodeId === node.id;
                        const strokeColor =
                            node.state === 'regression_risk'
                                ? '#f43f5e'
                                : node.state === 'semantic_safe'
                                    ? '#10b981'
                                    : node.state === 'cosmetic'
                                        ? '#64748b'
                                        : '#334155';

                        const fillColor =
                            node.state === 'regression_risk'
                                ? '#2a0b16'
                                : node.state === 'semantic_safe'
                                    ? '#07261d'
                                    : '#0f172a';

                        return (
                            <g
                                key={node.id}
                                transform={`translate(${pos.x - 100}, ${pos.y - 22})`}
                                className="cursor-pointer"
                                onClick={() => {
                                    setSelectedNodeId(node.id);
                                    onSelectSymbol?.(node.label);
                                }}
                            >
                                <rect
                                    width="200"
                                    height="44"
                                    rx="8"
                                    fill={fillColor}
                                    stroke={isSelected ? '#facc15' : strokeColor}
                                    strokeWidth={isSelected ? 2.2 : 1.4}
                                />
                                <text x="12" y="18" fill="#f1f5f9" fontSize="11.5" fontFamily="monospace">
                                    {node.label.slice(0, 24)}
                                </text>
                                <text x="12" y="33" fill="#94a3b8" fontSize="10">
                                    Loop O(N^{node.loopDepthAfter}) • {node.branchesAfter} branches
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </HorizontalScrollContainer>

            {selectedNode && (
                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/90 p-3 text-xs text-slate-200">
                    <div>
                        <div className="flex items-center gap-1.5 font-mono font-semibold text-cyan-300">
                            <span>{selectedNode.label}</span>
                            <ArrowRight className="h-3 w-3 text-slate-500" />
                            <span className="text-[11px] uppercase text-slate-400">{selectedNode.state}</span>
                        </div>
                        <p className="mt-1 text-slate-300">{selectedNode.summary}</p>
                    </div>
                </div>
            )}
        </div>
    );
}