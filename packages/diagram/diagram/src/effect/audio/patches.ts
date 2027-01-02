import type { GraphNodeDef, GraphPatch } from '@weasel-js/audio';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { AudioStageNodes } from './nodes';
import { edgeKey, type LivePlan, type PlanEdge, type PlanNode } from './plan';

/** Makes the def for a node that is added or replaced. */
export type BuildNode = (id: string, node: PlanNode) => GraphNodeDef;

function sameSettings(a: PlanNode['settings'], b: PlanNode['settings']): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && Object.is(a[k], b[k]));
}

/** `now`'s settings with each capacity `was` was built with kept, when the rest match and none asks for more; else undefined. */
function keptSettings(was: PlanNode, now: PlanNode, capacities: readonly string[]): PlanNode['settings'] | undefined {
  const caps = new Set(capacities);
  const keys = Object.keys(now.settings);
  if (keys.length !== Object.keys(was.settings).length) return undefined;
  const kept: Record<string, unknown> = {};
  for (const k of keys) {
    const [a, b] = [getOwn(was.settings, k), getOwn(now.settings, k)];
    if (!Object.hasOwn(was.settings, k)) return undefined;
    if (caps.has(k) ? !(typeof a === 'number' && typeof b === 'number' && b <= a) : !Object.is(a, b)) return undefined;
    setOwn(kept, k, a);
  }
  return kept;
}

/** `planned` with each node that `from` built with enough capacity holding `from`'s capacities, so the diff
 *  writes its levels rather than replacing it, and a later edit compares against what the node holds. */
export function withBuiltCapacities(from: LivePlan, planned: LivePlan, nodes: AudioStageNodes): LivePlan {
  let out: Record<string, PlanNode> | undefined;
  for (const [id, now] of Object.entries(planned.nodes)) {
    const was = getOwn(from.nodes, id);
    const capacities = getOwn(nodes, now.type)?.capacities;
    if (was === undefined || was.type !== now.type || capacities === undefined || capacities.length === 0) continue;
    const settings = keptSettings(was, now, capacities);
    if (settings === undefined) continue;
    out ??= { ...planned.nodes };
    setOwn(out, id, { ...now, settings });
  }
  return out === undefined ? planned : { ...planned, nodes: out };
}

const touches = (e: PlanEdge, ids: ReadonlySet<string>): boolean =>
  ids.has(e.from) || ('node' in e.to && ids.has(e.to.node));

/** The patches that turn the graph `prev` describes into the one `next` describes. */
export function diffPlans(prev: LivePlan, next: LivePlan, build: BuildNode): GraphPatch[] {
  const prevIds = Object.keys(prev.nodes).sort();
  const nextIds = Object.keys(next.nodes).sort();
  const gone = new Set<string>(); // removed, or removed to change type: their old edges are dropped
  const fresh = new Set<string>(); // gone, or newly added: every edge touching them in `next` is connected
  const clusters = {
    disconnect: [] as GraphPatch[],
    remove: [] as GraphPatch[],
    add: [] as GraphPatch[],
    replace: [] as GraphPatch[],
    set: [] as GraphPatch[],
    connect: [] as GraphPatch[],
  };

  for (const id of prevIds) {
    const now = getOwn(next.nodes, id);
    if (now === undefined || now.type !== prev.nodes[id]!.type) {
      gone.add(id);
      fresh.add(id);
      clusters.remove.push({ kind: 'remove', id });
    }
  }
  for (const id of nextIds) {
    const now = next.nodes[id]!;
    const was = getOwn(prev.nodes, id);
    if (was === undefined || gone.has(id)) {
      fresh.add(id);
      clusters.add.push({ kind: 'add', id, def: build(id, now) });
    } else if (!sameSettings(was.settings, now.settings) || Object.keys(was.levels).some((k) => !Object.hasOwn(now.levels, k))) {
      clusters.replace.push({ kind: 'replace', id, def: build(id, now) });
    } else {
      for (const param of Object.keys(now.levels).sort()) {
        const value = now.levels[param]!;
        if (!Object.is(getOwn(was.levels, param), value)) clusters.set.push({ kind: 'set', id, param, value });
      }
    }
  }

  const nextKeys = new Set(next.edges.map(edgeKey));
  const prevKeys = new Set(prev.edges.map(edgeKey));
  for (const e of prev.edges) {
    if (!nextKeys.has(edgeKey(e)) && !touches(e, gone)) {
      clusters.disconnect.push({ kind: 'disconnect', from: e.from, to: e.to });
    }
  }
  for (const e of next.edges) {
    if (!prevKeys.has(edgeKey(e)) || touches(e, fresh)) clusters.connect.push({ kind: 'connect', from: e.from, to: e.to });
  }

  return [
    ...clusters.disconnect,
    ...clusters.remove,
    ...clusters.add,
    ...clusters.replace,
    ...clusters.set,
    ...clusters.connect,
  ];
}
