/** Development warnings for the ids a diagram's data names but never declares. */
import { getOwn, isDev } from '@weasel-js/registry';
import type { DiagramData } from './dataTypes';
import { firstSight } from './firstSight';

const unwarned = firstSight();

/** In dev, warns once per id that an edge end, a cluster member or a container or lane member names an id that
 *  is not in `ids`, the diagram's node, cluster, container and lane ids. */
export function warnUnknownRefs(data: DiagramData, ids: ReadonlySet<string>): void {
  if (!isDev()) return;
  const check = (id: string, where: string): void => {
    if (ids.has(id) || !unwarned(id)) return;
    console.warn(`@weasel-js/diagram: ${where} names "${id}", which is no node, cluster, or container; it is left out`);
  };
  for (const e of data.edges) {
    check(e.from, `an edge from "${e.from}" to "${e.to}"`);
    check(e.to, `an edge from "${e.from}" to "${e.to}"`);
  }
  for (const g of data.clusters ?? []) for (const m of g.members) check(m, `cluster "${g.id}"`);
  for (const c of data.containers ?? []) {
    if (c.role === 'container') for (const m of c.members ?? []) check(m, `container "${c.id}"`);
    else for (const l of c.lanes ?? []) for (const m of l.members ?? []) check(m, `lane "${l.id}"`);
  }
}

const unwarnedFields = firstSight();

/** The fields each region role ignores: the other role's. */
const IGNORED_BY = { container: ['lanes', 'axis'], pool: ['members', 'reorder'] } as const;

/** In dev, warns once per region and field that data typed loosely gives a container a pool's `lanes` or `axis`, or a
 *  pool a container's `members` or `reorder`, which its role ignores. */
export function warnIgnoredRegionFields(data: DiagramData): void {
  if (!isDev()) return;
  for (const c of data.containers ?? []) {
    const ignored = IGNORED_BY[c.role] as readonly string[] | undefined;
    for (const field of ignored ?? []) {
      if (getOwn(c as unknown as Record<string, unknown>, field) === undefined || !unwarnedFields(`${c.id}\u0000${field}`)) continue;
      console.warn(`@weasel-js/diagram: ${c.role} "${c.id}" gives \`${field}\`, which only a ${c.role === 'pool' ? 'container' : 'pool'} reads; it is ignored`);
    }
  }
}
