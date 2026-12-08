import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { Kind } from '../data-types.ts';
import { kindPaths } from '../vocabulary.ts';
import type { GraphSearch } from './graph-search.ts';

export interface DrawnNode {
  readonly key: string;
  readonly label: string;
  /** The name a screen reader announces. */
  readonly name: string;
  readonly size: number;
  readonly marketplace: boolean;
  /** Another graph view, an item page, or nothing to open. */
  readonly to: Partial<GraphSearch> | { readonly kind: Kind; readonly id: string } | undefined;
}

export interface DrawnEdge {
  readonly from: string;
  readonly to: string;
  readonly width: number;
  readonly title?: string;
}

interface Place {
  readonly x: number;
  readonly y: number;
  readonly angle: number;
  /** Whether the label points outward along the radius, else it sits below the node. */
  readonly radial: boolean;
  /** The radius that takes taps and shows the focus ring, short of the next node on the ring. */
  readonly hit: number;
}

const ringGap = 110;
// A ring of more nodes than this turns its labels outward, so neighbors do not overlap.
const radialLabels = 12;
const charWidth = 7;
// A node takes taps within 22 px where its ring leaves room, so its target is 44 px wide at full size.
const hitRadius = 22;

/** How far a node's label reaches from the node's center, outward or to either side. */
function labelReach({ label, size }: DrawnNode, radial: boolean): number {
  return radial ? size + 8 + label.length * charWidth : Math.max(size + 20, (label.length * charWidth) / 2 + 8);
}

/** The place of each node and the half width of the drawing with its labels. */
function placeNodes(rings: readonly (readonly DrawnNode[])[]): { places: Map<string, Place>; extent: number } {
  const places = new Map<string, Place>();
  let radius = 0;
  let extent = hitRadius;
  for (const [index, ring] of rings.entries()) {
    if (ring.length === 0) continue;
    const radial = ring.length > radialLabels;
    const room = ring.reduce(
      (sum, node) => sum + Math.max(2 * node.size + 6, radial ? 16 : node.label.length * charWidth + 12),
      0,
    );
    radius = index === 0 && ring.length === 1 ? 0 : Math.max(radius + ringGap, room / (2 * Math.PI));
    extent = Math.max(extent, radius + Math.max(...ring.map((node) => labelReach(node, radial))));
    const spacing = ring.length === 1 ? Infinity : 2 * radius * Math.sin(Math.PI / ring.length);
    for (const [position, node] of ring.entries()) {
      const angle = (2 * Math.PI * position) / ring.length - Math.PI / 2;
      const hit = Math.max(node.size, Math.min(hitRadius, spacing / 2));
      places.set(node.key, { x: radius * Math.cos(angle), y: radius * Math.sin(angle), angle, radial, hit });
    }
  }
  return { places, extent: Math.ceil(extent) };
}

/** Nodes on concentric rings, a single node of the first ring in the center, with straight edges between them. */
export function RadialGraph({
  label,
  rings,
  edges,
}: {
  label: string;
  rings: readonly (readonly DrawnNode[])[];
  edges: readonly DrawnEdge[];
}) {
  const { places, extent } = placeNodes(rings);
  return (
    <svg
      className="graph"
      width={2 * extent}
      viewBox={`${-extent} ${-extent} ${2 * extent} ${2 * extent}`}
      role="group"
      aria-label={label}
    >
      <g aria-hidden="true">
        {edges.map((edge) => {
          const from = places.get(edge.from);
          const to = places.get(edge.to);
          return from === undefined || to === undefined ? null : (
            <line key={`${edge.from} ${edge.to}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={edge.width}>
              {edge.title === undefined ? null : <title>{edge.title}</title>}
            </line>
          );
        })}
      </g>
      {rings.flat().map((node) => {
        const place = places.get(node.key);
        return place === undefined ? null : (
          <NodeLink key={node.key} node={node}>
            <g transform={`translate(${place.x} ${place.y})`}>
              <circle className="graph-hit" r={place.hit} />
              {node.marketplace ? (
                <rect x={-node.size} y={-node.size} width={2 * node.size} height={2 * node.size} />
              ) : (
                <circle r={node.size} />
              )}
              <NodeLabel node={node} place={place} />
            </g>
          </NodeLink>
        );
      })}
    </svg>
  );
}

function NodeLabel({ node: { label, size }, place: { angle, radial } }: { node: DrawnNode; place: Place }) {
  if (!radial)
    return (
      <text y={size + 14} textAnchor="middle">
        {label}
      </text>
    );
  // A label on the left half turns half a circle more, so it reads left to right.
  const left = Math.cos(angle) < 0;
  return (
    <text
      transform={`rotate(${(angle * 180) / Math.PI + (left ? 180 : 0)})`}
      x={left ? -size - 4 : size + 4}
      dy="0.35em"
      textAnchor={left ? 'end' : 'start'}
    >
      {label}
    </text>
  );
}

/** The node as a link that takes focus and opens on Enter, or as it is when it opens nothing. */
function NodeLink({ node: { to, name }, children }: { node: DrawnNode; children: ReactNode }) {
  if (to === undefined) return children;
  return 'id' in to ? (
    <Link to="/$kind/$id/" params={{ kind: kindPaths[to.kind], id: to.id }} className="graph-node" aria-label={name}>
      {children}
    </Link>
  ) : (
    <Link to="/graph/" search={(previous) => ({ ...previous, ...to })} className="graph-node" aria-label={name}>
      {children}
    </Link>
  );
}
