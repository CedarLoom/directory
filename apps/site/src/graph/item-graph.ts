import type { Kind, Row } from '../data-types.ts';

export type GraphRow = Pick<Row, 'kind' | 'id' | 'name' | 'owner' | 'repo' | 'tags'>;

/** The marketplaces that list each item, by `kind/id`; an item without a listing has no entry. */
export type Listings = Readonly<Record<string, readonly string[]>>;

export type GraphNode =
  | {
      readonly type: 'item';
      readonly key: string;
      readonly kind: Kind;
      readonly id: string;
      readonly name: string;
      /** The name, with the repository name added where another item of the kind has the same name. */
      readonly label: string;
      readonly tags: readonly string[];
      /** Groups the items of one repository, never shown as a label. */
      readonly repository: string;
    }
  | { readonly type: 'marketplace'; readonly key: string; readonly id: string };

export interface Cluster {
  readonly tag: string;
  /** The keys of the items with this tag. */
  readonly items: readonly string[];
}

export interface ClusterLink {
  readonly tags: readonly [string, string];
  /** The number of items with both tags. */
  readonly shared: number;
}

export interface ItemGraph {
  readonly nodes: ReadonlyMap<string, GraphNode>;
  /** Item key to marketplace key, one per listing. */
  readonly edges: readonly (readonly [string, string])[];
  readonly neighbors: ReadonlyMap<string, readonly string[]>;
  /** Largest first. */
  readonly clusters: readonly Cluster[];
}

function itemKey(kind: Kind, id: string): string {
  return `${kind}/${id}`;
}

function marketplaceKey(id: string): string {
  return `marketplace/${id}`;
}

function push(map: Map<string, string[]>, key: string, value: string): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

/** Names each item, adding its repository name, never its owner, where its kind and name are not unique. */
function labelsOf(rows: readonly GraphRow[]): (row: GraphRow) => string {
  const counts = new Map<string, number>();
  for (const { kind, name } of rows) counts.set(`${kind}/${name}`, (counts.get(`${kind}/${name}`) ?? 0) + 1);
  return ({ kind, name, repo }) =>
    (counts.get(`${kind}/${name}`) ?? 0) > 1 && repo !== undefined ? `${name} (${repo})` : name;
}

/** The graph of the listed items, the marketplaces that list them and their tag clusters. */
export function itemGraph(rows: readonly GraphRow[], listings: Listings): ItemGraph {
  const nodes = new Map<string, GraphNode>();
  const edges: [string, string][] = [];
  const neighbors = new Map<string, string[]>();
  const tagItems = new Map<string, string[]>();
  const labelOf = labelsOf(rows);
  for (const row of rows) {
    const { kind, id, name, owner, repo } = row;
    const key = itemKey(kind, id);
    // The data contracts do not rule out repeats, which would count an item twice.
    const tags = [...new Set(row.tags)];
    // An item without a repository forms a group of its own.
    const repository = `${owner ?? ''}/${repo ?? key}`;
    nodes.set(key, { type: 'item', key, kind, id, name, label: labelOf(row), tags, repository });
    for (const tag of tags) push(tagItems, tag, key);
    for (const marketplace of new Set(listings[key])) {
      const target = marketplaceKey(marketplace);
      if (!nodes.has(target)) nodes.set(target, { type: 'marketplace', key: target, id: marketplace });
      edges.push([key, target]);
      push(neighbors, key, target);
      push(neighbors, target, key);
    }
  }
  const clusters = [...tagItems]
    .map(([tag, items]) => ({ tag, items }))
    .toSorted((a, b) => b.items.length - a.items.length || a.tag.localeCompare(b.tag, 'en'));
  return { nodes, edges, neighbors, clusters };
}

/** A link between each two of the clusters that share items, in the order of the clusters. */
export function clusterLinksOf(clusters: readonly Cluster[]): ClusterLink[] {
  const links: ClusterLink[] = [];
  for (const [index, a] of clusters.entries()) {
    const inA = new Set(a.items);
    for (const b of clusters.slice(index + 1)) {
      const shared = b.items.filter((key) => inA.has(key)).length;
      if (shared > 0) links.push({ tags: [a.tag, b.tag], shared });
    }
  }
  return links;
}

export interface Network {
  /** Grouped by repository, then by name. */
  readonly items: readonly Extract<GraphNode, { type: 'item' }>[];
  readonly marketplaces: readonly Extract<GraphNode, { type: 'marketplace' }>[];
  readonly edges: readonly (readonly [string, string])[];
}

/** The items of a tag, of one kind or all, with the marketplaces that list them. */
export function networkOf(graph: ItemGraph, tag: string, kind: Kind | undefined): Network {
  const items = (graph.clusters.find((cluster) => cluster.tag === tag)?.items ?? [])
    .flatMap((key) => {
      const node = graph.nodes.get(key);
      return node?.type === 'item' && (kind === undefined || node.kind === kind) ? [node] : [];
    })
    .toSorted((a, b) => a.repository.localeCompare(b.repository, 'en') || a.name.localeCompare(b.name, 'en'));
  const shown = new Set(items.map((item) => item.key));
  const edges = graph.edges.filter(([item]) => shown.has(item));
  const marketplaces = [...new Set(edges.map(([, marketplace]) => marketplace))].toSorted().flatMap((key) => {
    const node = graph.nodes.get(key);
    return node?.type === 'marketplace' ? [node] : [];
  });
  return { items, marketplaces, edges };
}

/** The nodes one hop from a node, and with two hops also those one hop further, nearest first. */
export function egoOf(graph: ItemGraph, center: string, hops: 1 | 2): readonly (readonly string[])[] {
  const first = (graph.neighbors.get(center) ?? []).toSorted();
  if (hops === 1) return [first];
  const seen = new Set([center, ...first]);
  const second = new Set<string>();
  for (const node of first) for (const next of graph.neighbors.get(node) ?? []) if (!seen.has(next)) second.add(next);
  return [first, [...second].toSorted()];
}
