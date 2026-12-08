import { useLingui } from '@lingui/react/macro';
import { kindLabels } from '../labels.ts';
import type { GraphNode } from './item-graph.ts';
import type { DrawnNode } from './RadialGraph.tsx';

/** Draws an item as a small circle named with its kind, a marketplace as a square. */
export function useDrawnNode(): (node: GraphNode, to: DrawnNode['to']) => DrawnNode {
  const { t, i18n } = useLingui();
  return (node, to) =>
    node.type === 'item'
      ? {
          key: node.key,
          label: node.label,
          name: t({ id: 'graph.itemName', message: `${node.label}, ${i18n._(kindLabels[node.kind])}` }),
          size: 6,
          marketplace: false,
          to,
        }
      : {
          key: node.key,
          label: node.id,
          name: t({ id: 'graph.marketplaceName', message: `Marketplace ${node.id}` }),
          size: 7,
          marketplace: true,
          to,
        };
}
