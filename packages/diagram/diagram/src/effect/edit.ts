import type { Point as Vec2 } from '@weasel-js/geom';
import { freshId, getOwn, setOwn } from '@weasel-js/registry';
import type { DiagramLabel } from '../labelTrait';
import { kindOf } from './draw';
import { RESERVED_ID_PREFIX } from './check';
import { pruneClusters, settledClusters } from './clusterEdit';
import { pruneLookRoutes } from './lookRoutes';
import { paramKey } from './runner/params';
import { declaredIds, declaredOver, sceneIdsOf } from './sceneIds';
import { formatParam } from './stageTypes';
import type { EffectDoc, EffectParam, EffectParamControl, EffectPipeline, EffectStage, EffectWire } from './types';

const withPipeline = (doc: EffectDoc, pipeline: Partial<EffectPipeline>): EffectDoc => ({
  ...doc,
  pipeline: { ...doc.pipeline, ...pipeline },
});

/** `base` if no stage, group, or wire has it, else `base-2`, `base-3`, … Where one of theirs is what `base` is under,
 *  as `fx` is for `fx/blur`, `-` stands for each `/`. A `~` at its start, kept for the ids looks make, is left off;
 *  `stage` stands for a `base` of nothing else. */
export function nextStageId(p: EffectPipeline, base: string): string {
  let named = base;
  while (named.startsWith(RESERVED_ID_PREFIX)) named = named.slice(RESERVED_ID_PREFIX.length);
  if (named === '') named = 'stage';
  const free = declaredOver(named, declaredIds(p)) === undefined ? named : named.replaceAll('/', '-');
  return freshId(free, sceneIdsOf(p), { bare: true, from: 2 });
}

/** The first of `w1`, `w2`, … no stage, group, or wire has. */
export function nextWireId(p: EffectPipeline): string {
  return freshId('w', sceneIdsOf(p), { sep: '' });
}

/** Appends the stage, pinning it at `at` when given. */
export function addStage(doc: EffectDoc, stage: EffectStage, at?: Vec2): EffectDoc {
  const next = withPipeline(doc, { stages: [...doc.pipeline.stages, stage] });
  return at ? { ...next, places: { ...doc.places, [stage.id]: { x: at.x, y: at.y } } } : next;
}

/** Drops the stages with their wires, places, routes and cluster memberships,
 *  and any cluster that leaves empty, with its box. */
export function removeStages(doc: EffectDoc, ids: readonly string[]): EffectDoc {
  if (ids.length === 0) return doc;
  const gone = new Set(ids);
  const wires = doc.pipeline.wires.filter((w) => !gone.has(w.from.stage) && !gone.has(w.to.stage));
  const kept = doc.pipeline.clusters ? pruneClusters(settledClusters(doc.pipeline).clusters, gone) : undefined;
  const left = new Set(kept?.map((g) => g.id));
  const boxes = doc.clusterBoxes === undefined ? undefined : Object.entries(doc.clusterBoxes).filter(([id]) => left.has(id));
  const { clusterBoxes: _was, ...rest } = doc;
  return pruneRoutes({
    ...rest,
    pipeline: {
      ...doc.pipeline,
      stages: doc.pipeline.stages.filter((s) => !gone.has(s.id)),
      wires,
      ...(kept ? { clusters: kept } : {}),
    },
    places: Object.fromEntries(Object.entries(doc.places).filter(([id]) => !gone.has(id))),
    ...(boxes !== undefined && boxes.length > 0 ? { clusterBoxes: Object.fromEntries(boxes) } : {}),
  });
}

/** `doc` keeping only the routes, under every look, of wires it still has,
 *  less those of the `rewired` wires, whose ends now join other ports. */
export function pruneRoutes(doc: EffectDoc, rewired: readonly string[] = []): EffectDoc {
  const pruned = pruneLabels(pruneLookRoutes(doc, rewired));
  if (pruned.routes === undefined) return pruned;
  const ids = new Set(doc.pipeline.wires.flatMap((w) => (w.id === undefined || rewired.includes(w.id) ? [] : [w.id])));
  return { ...pruned, routes: Object.fromEntries(Object.entries(pruned.routes).filter(([id]) => ids.has(id))) };
}

/** `doc` without the label placements of wires it no longer has. A rewired wire keeps its own. */
function pruneLabels(doc: EffectDoc): EffectDoc {
  if (doc.labels === undefined) return doc;
  const ids = new Set(doc.pipeline.wires.flatMap((w) => (w.id === undefined ? [] : [w.id])));
  const kept = Object.entries(doc.labels).filter(([id]) => ids.has(id));
  const { labels: _was, ...rest } = doc;
  return kept.length > 0 ? { ...rest, labels: Object.fromEntries(kept) } : rest;
}

/** Puts wire `wire`'s label at `placement`; `null` gives it back to the look. */
export function setWireLabel(doc: EffectDoc, wire: string, placement: DiagramLabel | null): EffectDoc {
  const { [wire]: _was, ...others } = doc.labels ?? {};
  const { labels: _all, ...rest } = doc;
  const labels = placement === null ? others : { ...others, [wire]: placement };
  return Object.keys(labels).length > 0 ? { ...rest, labels } : rest;
}

/** Routes wire `wire` through `points`; none clears its route, and returns `doc` itself when it has none. */
export function setWireRoute(doc: EffectDoc, wire: string, points: readonly Vec2[]): EffectDoc {
  if (points.length === 0 && (doc.routes === undefined || getOwn(doc.routes, wire) === undefined)) return doc;
  const { [wire]: _was, ...rest } = doc.routes ?? {};
  const routes = points.length > 0 ? { ...rest, [wire]: points.map((p) => ({ x: p.x, y: p.y })) } : rest;
  const { routes: _all, ...others } = doc;
  return Object.keys(routes).length > 0 ? { ...others, routes } : others;
}

/** Mints an id when the wire has none. */
export function addWire(doc: EffectDoc, wire: EffectWire): EffectDoc {
  const w = wire.id === undefined ? { ...wire, id: nextWireId(doc.pipeline) } : wire;
  return withPipeline(doc, { wires: [...doc.pipeline.wires, w] });
}

/** An id-less wire is never matched: run `ensureWireIds` first. */
export function removeWires(doc: EffectDoc, ids: readonly string[]): EffectDoc {
  const gone = new Set(ids);
  return pruneRoutes(withPipeline(doc, { wires: doc.pipeline.wires.filter((w) => w.id === undefined || !gone.has(w.id)) }));
}

/** An id-less wire is never matched: run `ensureWireIds` first. */
export function reconnectWire(doc: EffectDoc, id: string, end: 'from' | 'to', to: { stage: string; port: string }): EffectDoc {
  if (!doc.pipeline.wires.some((w) => w.id === id && !sameRef(end === 'from' ? w.from : w.to, to))) return doc;
  return pruneRoutes(withPipeline(doc, {
    wires: doc.pipeline.wires.map((w) => (w.id === id ? { ...w, [end]: { stage: to.stage, port: to.port } } : w)),
  }), [id]);
}

const addressed = (p: EffectParam, i: number, key: string | number) => (typeof key === 'number' ? i === key : paramKey(p) === key);

/** Replaces a param's control and re-formats its display value. `param` is the param's id (its label when it has
 *  none), which reaches every param answering to it, or its index in the stage's params, which reaches that one. */
export function setParam(doc: EffectDoc, stage: string, param: string | number, control: EffectParamControl): EffectDoc {
  return withPipeline(doc, {
    stages: doc.pipeline.stages.map((s) =>
      s.id !== stage || !s.params
        ? s
        : { ...s, params: s.params.map((p, i) => (addressed(p, i, param) ? { ...p, control, value: formatParam(control) } : p)) },
    ),
  });
}

/** Pins each stage at its new position. */
export function moveStages(doc: EffectDoc, moves: readonly { id: string; x: number; y: number }[]): EffectDoc {
  const places = { ...doc.places };
  for (const m of moves) setOwn(places, m.id, { x: m.x, y: m.y });
  return { ...doc, places };
}

/** Sets the value types whose lanes `lanes` draws first, top down. */
export function setLaneOrder(doc: EffectDoc, order: readonly string[]): EffectDoc {
  return { ...doc, laneOrder: [...order] };
}

/** Mints ids for id-less wires, for each wire repeating an earlier wire's id, and for each named for a
 *  stage or group, so an edit through one id touches one wire; returns `doc` itself when every wire has an id of its own. */
export function ensureWireIds(doc: EffectDoc): EffectDoc {
  const seen = new Set([...doc.pipeline.stages.map((s) => s.id), ...(doc.pipeline.clusters ?? []).map((g) => g.id)]);
  const minted = doc.pipeline.wires.map((w) => {
    const own = w.id !== undefined && !seen.has(w.id);
    if (own) seen.add(w.id!);
    return !own;
  });
  if (!minted.includes(true)) return doc;
  const used = sceneIdsOf(doc.pipeline);
  const wires = doc.pipeline.wires.map((w, k) => {
    if (!minted[k]) return w;
    const id = freshId('w', used, { sep: '' });
    used.add(id);
    return { ...w, id };
  });
  return withPipeline(doc, { wires });
}

type Ref = { stage: string; port: string };
const sameRef = (a: Ref, b: Ref) => a.stage === b.stage && a.port === b.port;

/** Whether input `to` of `p` takes many wires. */
export const takesMany = (p: EffectPipeline, to: Ref): boolean =>
  p.stages.find((s) => s.id === to.stage)?.inputs?.find((i) => i.id === to.port)?.many === true;

/** The exits whose downstream wires reach a source port. */
function exitsReaching(decision: EffectStage, source: Ref, outgoing: ReadonlyMap<string, readonly EffectWire[]>): Set<string> {
  const exits = decision.outputs ?? [];
  if (source.stage === decision.id) return new Set(exits.filter((p) => p.id === source.port).map((p) => p.id));
  const feeds = outgoing.get(decision.id) ?? [];
  return new Set(exits.filter((exit) => {
    const seen = new Set([decision.id]);
    const pending = feeds.filter((w) => w.from.port === exit.id).map((w) => w.to.stage);
    for (const stage of pending) {
      if (stage === source.stage) return true;
      if (seen.has(stage)) continue;
      seen.add(stage);
      for (const wire of outgoing.get(stage) ?? []) pending.push(wire.to.stage);
    }
    return false;
  }).map((p) => p.id));
}

/** A feed repeats an existing connection or competes with it for a single-value input. */
export function inputFed(p: EffectPipeline, wires: readonly EffectWire[], from: Ref, to: Ref): boolean {
  const feeds = wires.filter((w) => sameRef(w.to, to));
  if (feeds.some((w) => sameRef(w.from, from))) return true;
  if (feeds.length === 0 || takesMany(p, to)) return false;
  const outgoing = new Map<string, EffectWire[]>();
  for (const wire of wires) {
    const list = outgoing.get(wire.from.stage);
    if (list === undefined) outgoing.set(wire.from.stage, [wire]);
    else list.push(wire);
  }
  const branches = p.stages.filter((s) => kindOf(s) === 'decision').flatMap((stage) => {
    const exits = exitsReaching(stage, from, outgoing);
    return exits.size > 0 ? [{ stage, exits }] : [];
  });
  return feeds.some((wire) => !branches.some(({ stage, exits }) => {
    const other = exitsReaching(stage, wire.from, outgoing);
    return other.size > 0 && [...other].every((exit) => !exits.has(exit));
  }));
}

/** An output into an input of the same type, both existing, on different stages. */
export function canWire(p: EffectPipeline, from: { stage: string; port: string }, to: { stage: string; port: string }): boolean {
  if (from.stage === to.stage) return false;
  const out = p.stages.find((s) => s.id === from.stage)?.outputs?.find((x) => x.id === from.port);
  const inn = p.stages.find((s) => s.id === to.stage)?.inputs?.find((x) => x.id === to.port);
  return out !== undefined && inn !== undefined && out.type === inn.type;
}
