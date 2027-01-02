/**
 * The chain layout over random nested clusters: nothing hung beside the line stands in the box of a cluster it is not
 * in, and two clusters' boxes overlap only where one is nested in the other. Clusters whose line members interleave
 * overlap whatever the layout does, so each is let off the other's members.
 */
import { maxOf, minOf } from '@weasel-js/geom';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chain } from './chain';
import { graphOf, nestedBoxOf, overlaps, placed } from './clusterFixture';

const drawing = fc.record({
  line: fc.integer({ min: 1, max: 5 }),
  /** What each hung node is wired to, by index, and the cluster it is in. */
  hung: fc.array(fc.nat(20), { maxLength: 8 }),
  /** Each cluster's parent: an earlier cluster, or none. */
  parents: fc.array(fc.integer({ min: -1, max: 3 }), { minLength: 1, maxLength: 4 }),
  homes: fc.array(fc.integer({ min: -2, max: 3 }), { minLength: 13, maxLength: 13 }),
}).map(({ line, hung, parents, homes }) => {
  const lineIds = Array.from({ length: line }, (_, i) => `l${i}`);
  const ids = [...lineIds, ...hung.map((_, i) => `h${i}`)];
  const edges = [
    ...lineIds.slice(1).map((id, i): [string, string] => [lineIds[i]!, id]),
    ...hung.map((to, i): [string, string] => [`h${i}`, ids[to % (line + i)]!]),
  ];
  let clusters: Record<string, string[]> = {};
  parents.forEach((_, k) => {
    clusters[`c${k}`] = [
      ...ids.filter((_id, i) => homes[i] === k),
      ...parents.flatMap((p, c) => (p === k && c > k ? [`c${c}`] : [])),
    ];
  });
  // Drop the empty ones, innermost first.
  for (const id of Object.keys(clusters).reverse()) {
    if (clusters[id]!.length > 0) continue;
    clusters = Object.fromEntries(Object.entries(clusters).filter(([c]) => c !== id).map(([c, m]) => [c, m.filter((x) => x !== id)]));
  }
  return { lineIds, ids, edges, clusters };
});

describe('chain over nested clusters', () => {
  it.each(['after', 'before'] as const)('keeps what hangs %s the line out of boxes it is not in', async (chainSide) => {
    await fc.assert(fc.property(drawing, ({ lineIds, ids, edges, clusters }) => {
      const nodesIn = (id: string): string[] => clusters[id]!.flatMap((m) => (m in clusters ? nodesIn(m) : [m]));
      const at = placed(graphOf(ids, edges, clusters), chain, { direction: 'right', chain: lineIds, nodeGap: 8, chainSide });
      const all = Object.keys(clusters).map((id) => {
        const nodes = nodesIn(id);
        const on = nodes.flatMap((n) => (lineIds.includes(n) ? [lineIds.indexOf(n)] : []));
        return { id, nodes, on, box: nestedBoxOf(at, clusters, id, 12) };
      });
      type Drawn = (typeof all)[number];
      const unnested = (g: Drawn, h: Drawn) => !g.nodes.some((n) => h.nodes.includes(n));
      const interleaved = (g: Drawn, h: Drawn) => unnested(g, h) && g.on.length > 0 && h.on.length > 0
        && minOf(g.on) <= maxOf(h.on) && minOf(h.on) <= maxOf(g.on);
      const forcedOn = (g: Drawn) => new Set(all.filter((h) => interleaved(g, h)).flatMap((h) => h.nodes));
      for (const g of all) {
        const forced = forcedOn(g);
        for (const id of ids) {
          if (lineIds.includes(id) || g.nodes.includes(id) || forced.has(id)) continue;
          expect(overlaps(g.box, at.get(id)!), `${id} in ${g.id}`).toBe(false);
        }
        for (const h of all) {
          if (h === g || !unnested(g, h) || h.nodes.every((n) => forced.has(n)) || g.nodes.every((n) => forcedOn(h).has(n))) continue;
          expect(overlaps(g.box, h.box), `${g.id} over ${h.id}`).toBe(false);
        }
      }
    }), { numRuns: 2000 });
  });
});
