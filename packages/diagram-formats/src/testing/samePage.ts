/** Comparing pages a reader made, where only what is on the page counts and not the order it was listed in. */
import { stableStringify } from '@weasel-js/core';
import type { DataContainer } from '@weasel-js/diagram';
import type { DiagramDocument, GraphPage } from '../document';

/** By code unit, a total order: `localeCompare` ties distinct strings, such as one holding a zero-width space. */
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** `items` by id, and those with the same id, such as edges with none, by their whole content, whatever order
 *  its keys were set in. */
const byId = <T extends { id?: string }>(items: readonly T[] | undefined): T[] | undefined =>
  items === undefined ? undefined
    : [...items].sort((a, b) => compare(a.id ?? '', b.id ?? '') || compare(stableStringify(a), stableStringify(b)));

/** `page` with its nodes, edges, containers, clusters, and every member list sorted by id. A pool's lanes keep their
 *  order, which is the order they are drawn in, as do the cards in a kanban board's lanes, which are its columns. */
export function sortedPage(page: GraphPage): GraphPage {
  const { data } = page;
  const laneMembers = (members: readonly string[]) => (page.notation === 'kanban' ? [...members] : [...members].sort());
  // Both roles' fields, as a page read from untyped data may hold either.
  const containers = byId(data.containers)?.map((c) => ({
    ...c,
    ...(c.members !== undefined ? { members: [...c.members].sort() } : {}),
    ...(c.lanes !== undefined ? { lanes: c.lanes.map((l) => ({ ...l, ...(l.members ? { members: laneMembers(l.members) } : {}) })) } : {}),
  }) as DataContainer);
  const clusters = byId(data.clusters)?.map((c) => ({ ...c, members: [...c.members].sort() }));
  return {
    ...page,
    data: {
      ...data, nodes: byId(data.nodes)!, edges: byId(data.edges)!,
      ...(containers !== undefined ? { containers } : {}), ...(clusters !== undefined ? { clusters } : {}),
    },
  };
}

/** The one graph page a one-page reader made. */
export const onlyPage = (doc: DiagramDocument): GraphPage => {
  if (doc.pages.length !== 1 || doc.pages[0]!.kind !== 'graph') throw new Error('expected one graph page');
  return doc.pages[0]!;
};
