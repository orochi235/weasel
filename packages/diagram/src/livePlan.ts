/**
 * The wait before a live run whose layout answers later: a `LayoutPlanner`
 * that returns a promise.
 *
 * Only the newest request is answered, and only while the graph it was asked
 * about is still the one on screen. A drag, an edit, or a node added while the
 * answer was on its way makes the plan describe somewhere the diagram no
 * longer is, so the answer is dropped and the run never starts.
 */
import { createLatest } from '@weasel-js/registry';
import { useEffect, useMemo, useRef } from 'react';
import type { Graph } from './graph';
import type { LayoutPlan } from './layout';

/** The shape of a graph, as a string that changes when a node or edge appears or disappears: an edge by its id as
 *  well as its ends, so a connector replaced by another between the same nodes changes it. */
export function shapeOf(graph: Graph): string {
  const nodes = graph.nodes.map((n) => JSON.stringify(n.id)).sort();
  const edges = graph.edges.map((e) => JSON.stringify([e.id, e.from, e.to])).sort();
  return `[${nodes.join(',')}]|[${edges.join(',')}]`;
}

/** Whether `a` and `b` hold the same value: plain arrays and objects by their entries, a typed array by its numbers
 *  and kind, any other object by its own enumerable fields under the same prototype. A key holding `undefined` reads
 *  as absent. */
function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (ArrayBuffer.isView(a)) {
    const [x, y] = [a as unknown as ArrayLike<number>, b as unknown as ArrayLike<number>];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i])) return false;
    return true;
  }
  if (Array.isArray(a)) {
    const y = b as unknown[];
    return a.length === y.length && a.every((v, i) => sameValue(v, y[i]));
  }
  const keys = (o: object) => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined).sort();
  const [ka, kb] = [keys(a), keys(b)];
  return ka.length === kb.length
    && ka.every((k, i) => k === kb[i] && sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** `items` in id order, so two graphs read alike whatever order their source gave. */
const byId = <T extends { id: string }>(items: readonly T[]): T[] =>
  [...items].sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));

const sameItems = <T extends { id: string }>(a: readonly T[], b: readonly T[]): boolean => {
  if (a.length !== b.length) return false;
  const [x, y] = [byId(a), byId(b)];
  if (x.some((item, i) => item.id !== y[i]!.id)) return false;
  // Items sharing an id compare as a group, in any order.
  return x.every((item, i) => sameValue(item, y[i]) || y.some((other) => other.id === item.id && sameValue(item, other)));
};

/** Whether `b` is `a` again, as a planner was handed it: every node whole (its box, pin, cluster, ports, outline and
 *  margin), every edge whole (its id, ends, ports, label room, waypoints and authorship), and the clusters. Any field
 *  a graph gains is compared with the rest. Order does not count. */
export function sameGraph(a: Graph, b: Graph): boolean {
  return sameItems(a.nodes, b.nodes) && sameItems(a.edges, b.edges) && sameItems(a.clusters ?? [], b.clusters ?? []);
}

/** A live run's outstanding request for a plan. Stable for the life of the
 *  component; unmounting drops whatever is pending. */
export interface PendingPlan {
  /** Hand `ready` the plan once it arrives, or `failed` the reason it never
   *  will, unless another request or a `drop` comes first; a superseded
   *  request's failure is dropped with its answer. */
  request(answer: Promise<LayoutPlan>, ready: (plan: LayoutPlan) => void, failed: (error: unknown) => void): void;
  /** Forget the outstanding request. */
  drop(): void;
  isWaiting(): boolean;
}

export function usePendingPlan(): PendingPlan {
  const waiting = useRef(false);
  const pending = useMemo<PendingPlan>(() => {
    const requests = createLatest();
    return {
      request(answer, ready, failed) {
        const current = requests.take();
        waiting.current = true;
        void answer.then(
          (plan) => {
            if (!current()) return;
            waiting.current = false;
            ready(plan);
          },
          (error: unknown) => {
            if (!current()) return;
            waiting.current = false;
            failed(error);
          },
        );
      },
      drop() {
        requests.drop();
        waiting.current = false;
      },
      isWaiting: () => waiting.current,
    };
  }, []);
  useEffect(() => () => pending.drop(), [pending]);
  return pending;
}
