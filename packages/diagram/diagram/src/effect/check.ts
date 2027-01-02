import { claimClusters } from '../clusterTree';
import { wireLoops } from './runner/order';
import { paramKey } from './runner/params';
import { declaredIds, declaredOver } from './sceneIds';
import type { EffectCluster, EffectPipeline, EffectStage } from './types';
import { uniqueClusters, uniqueStages } from './unique';

/** One thing wrong with a pipeline, and where. */
export interface EffectProblem {
  kind: 'missing-stage' | 'missing-port' | 'wrong-direction' | 'type-mismatch'
    | 'duplicate-stage' | 'duplicate-port' | 'duplicate-param' | 'duplicate-wire' | 'duplicate-cluster' | 'missing-member' | 'duplicate-member' | 'cluster-loop' | 'bad-split'
    | 'reserved-id' | 'crowded-input' | 'self-wire' | 'wire-loop';
  message: string;
  stage?: string;
  /** Every stage in a `wire-loop`, in pipeline order; `stage` is the first. */
  stages?: string[];
  port?: string;
  /** What the param is addressed by: its `id`, or its `label` when it has none. */
  param?: string;
  /** Index into `pipeline.wires`. */
  wire?: number;
  cluster?: string;
  /** Every cluster in a `cluster-loop`, in pipeline order; `cluster` is the first. */
  clusters?: string[];
}

/** What `split` gets wrong on `stage`, or null. */
export function splitProblem(stage: EffectStage): string | null {
  const split = stage.split;
  if (split === undefined) return null;
  if (stage.kind !== 'decision') return 'has a split and is not a decision';
  const tested = (stage.inputs ?? []).find((p) => p.id === split.input);
  if (tested === undefined) return `splits on "${split.input}", which is not one of its inputs`;
  if (tested.many === true) return `splits on "${split.input}", which takes many wires and so has no one value to compare`;
  if (split.at.length === 0) return 'splits with no cuts';
  if (!split.at.every(Number.isFinite)) return 'has a cut that is not a finite number';
  if (split.at.some((cut, i) => i > 0 && cut <= split.at[i - 1]!)) return 'has cuts that are not in ascending order';
  const exits = (stage.outputs ?? []).length;
  if (exits !== split.at.length + 1) return `has ${split.at.length} cuts and ${exits} outputs; it needs ${split.at.length + 1}`;
  return null;
}

/** What a stage, port or cluster id starts with when a look made it: the lanes look's
 *  lane nodes, the rack look's skip and tap ports. Reserved wire ids are reported and omitted from drawn edges. */
export const RESERVED_ID_PREFIX = '~';

/** The first stage, port or cluster id a look draws from `pipeline` that starts with `RESERVED_ID_PREFIX`, as the words naming it. */
function firstReserved(pipeline: EffectPipeline): string | undefined {
  for (const stage of uniqueStages(pipeline)) {
    if (stage.id.startsWith(RESERVED_ID_PREFIX)) return `stage "${stage.id}"`;
    const port = [...(stage.inputs ?? []), ...(stage.outputs ?? [])].find((p) => p.id.startsWith(RESERVED_ID_PREFIX));
    if (port !== undefined) return `port "${stage.id}.${port.id}"`;
  }
  const cluster = uniqueClusters(pipeline).find((g) => g.id.startsWith(RESERVED_ID_PREFIX));
  return cluster === undefined ? undefined : `group "${cluster.id}"`;
}

/** Throws when `pipeline` has a stage, port or cluster id a look keeps for its own, naming `look`. A repeat is not drawn, so its ids are free. */
export function assertNoReservedIds(pipeline: EffectPipeline, look: string): void {
  const what = firstReserved(pipeline);
  if (what === undefined) return;
  throw new Error(`the ${look} look can't draw ${what}: ids starting with "${RESERVED_ID_PREFIX}" are kept for the ones looks make`);
}

/** Why the looks keep `id`, a declared stage, cluster, or wire id, for ids of their own, or `undefined`. */
function reservedReason(id: string, declared: ReadonlyMap<string, string>): string | undefined {
  if (id.startsWith(RESERVED_ID_PREFIX)) return `starts with "${RESERVED_ID_PREFIX}", which is kept for the ids looks make`;
  const over = declaredOver(id, declared);
  return over === undefined ? undefined : `is under ${declared.get(over)!} "${over}": ids starting with "${over}/" are kept for the parts drawn for it`;
}

/** Each port of `stage` with a reserved id, or an id an earlier port has. */
function portProblems(stage: EffectStage): EffectProblem[] {
  const out: EffectProblem[] = [];
  const seen = new Set<string>();
  for (const port of [...(stage.inputs ?? []), ...(stage.outputs ?? [])]) {
    if (port.id.startsWith(RESERVED_ID_PREFIX)) {
      out.push({ kind: 'reserved-id', stage: stage.id, port: port.id, message: `Port "${stage.id}.${port.id}" starts with "${RESERVED_ID_PREFIX}", which is kept for the ids looks make.` });
    }
    if (seen.has(port.id)) {
      out.push({ kind: 'duplicate-port', stage: stage.id, port: port.id, message: `Stage "${stage.id}" has two ports called "${port.id}".` });
    }
    seen.add(port.id);
  }
  return out;
}

/** Each param of `stage` addressed by the key an earlier one is. */
function paramProblems(stage: EffectStage): EffectProblem[] {
  const seen = new Set<string>();
  return (stage.params ?? []).flatMap((p): EffectProblem[] => {
    const key = paramKey(p);
    if (!seen.has(key)) {
      seen.add(key);
      return [];
    }
    return [{ kind: 'duplicate-param', stage: stage.id, param: key, message: `Stage "${stage.id}" has two params called "${key}".` }];
  });
}

/** Everything wrong with `pipeline`. Never throws. */
export function checkPipeline(pipeline: EffectPipeline): EffectProblem[] {
  const out: EffectProblem[] = [];
  const declared = declaredIds(pipeline);
  const stages = new Map<string, EffectStage>();
  for (const stage of pipeline.stages) {
    if (stages.has(stage.id)) {
      out.push({ kind: 'duplicate-stage', stage: stage.id, message: `Stage "${stage.id}" appears more than once.` });
      continue;
    }
    stages.set(stage.id, stage);
    const reserved = reservedReason(stage.id, declared);
    if (reserved !== undefined) out.push({ kind: 'reserved-id', stage: stage.id, message: `Stage "${stage.id}" ${reserved}.` });
    out.push(...portProblems(stage), ...paramProblems(stage));
    const split = splitProblem(stage);
    if (split !== null) out.push({ kind: 'bad-split', stage: stage.id, message: `Stage "${stage.id}" ${split}.` });
  }

  const wireIds = new Set<string>();
  const clusterNames = new Set((pipeline.clusters ?? []).map((g) => g.id));
  // Each input's feeding outputs, keyed as JSON pairs: a dotted `stage.port` can name two endpoints when an id holds a dot.
  const feeds = new Map<string, string[]>();
  pipeline.wires.forEach((wire, index) => {
    if (wire.id !== undefined) {
      const reserved = reservedReason(wire.id, declared);
      if (reserved !== undefined) out.push({ kind: 'reserved-id', wire: index, message: `Wire ${index}'s id "${wire.id}" ${reserved}.` });
      const owner = wireIds.has(wire.id) ? 'an earlier wire' : stages.has(wire.id) ? 'a stage' : clusterNames.has(wire.id) ? 'a group' : undefined;
      if (owner !== undefined) out.push({ kind: 'duplicate-wire', wire: index, message: `Wire ${index} has the id "${wire.id}" of ${owner}.` });
      wireIds.add(wire.id);
    }
    const ends = ([['from', 'outputs', 'inputs'], ['to', 'inputs', 'outputs']] as const).map(([end, own, other]) => {
      const ref = wire[end];
      const stage = stages.get(ref.stage);
      if (stage === undefined) {
        out.push({ kind: 'missing-stage', wire: index, stage: ref.stage, message: `Wire ${index} names stage "${ref.stage}", which does not exist.` });
        return null;
      }
      const port = (stage[own] ?? []).find((p) => p.id === ref.port);
      if (port !== undefined) return port;
      const wrong = (stage[other] ?? []).some((p) => p.id === ref.port);
      out.push(wrong
        ? { kind: 'wrong-direction', wire: index, stage: ref.stage, port: ref.port, message: `Wire ${index} ${end === 'from' ? 'starts at an input' : 'ends at an output'}, "${ref.stage}.${ref.port}".` }
        : { kind: 'missing-port', wire: index, stage: ref.stage, port: ref.port, message: `Wire ${index} names port "${ref.stage}.${ref.port}", which does not exist.` });
      return null;
    });
    const [from, to] = ends;
    if (from && to && from.type !== to.type) {
      out.push({ kind: 'type-mismatch', wire: index, message: `Wire ${index} joins a "${from.type}" output to a "${to.type}" input.` });
    }
    if (from && to) {
      if (wire.from.stage === wire.to.stage) {
        out.push({ kind: 'self-wire', wire: index, stage: wire.from.stage, message: `Wire ${index} connects stage "${wire.from.stage}" to itself.` });
      }
      const input = `${wire.to.stage}.${wire.to.port}`;
      const source = `${wire.from.stage}.${wire.from.port}`;
      const inputKey = JSON.stringify([wire.to.stage, wire.to.port]);
      const sourceKey = JSON.stringify([wire.from.stage, wire.from.port]);
      const earlier = feeds.get(inputKey) ?? [];
      // A one-wire input may have several feeds when a decision's branches rejoin; the runner takes the first reached.
      if (earlier.includes(sourceKey)) {
        out.push({ kind: 'crowded-input', wire: index, stage: wire.to.stage, port: wire.to.port, message: `Wire ${index} joins "${source}" to "${input}", as an earlier wire does.` });
      }
      feeds.set(inputKey, [...earlier, sourceKey]);
    }
  });

  out.push(...stageLoops(pipeline));

  const clusterIds = new Set<string>();
  const clusters = (pipeline.clusters ?? []).filter((cluster) => {
    const repeat = clusterIds.has(cluster.id);
    if (repeat || stages.has(cluster.id)) {
      out.push({
        kind: 'duplicate-cluster',
        cluster: cluster.id,
        message: repeat ? `Group "${cluster.id}" appears more than once.` : `Group "${cluster.id}" has the id of a stage.`,
      });
      return false;
    }
    clusterIds.add(cluster.id);
    const reserved = reservedReason(cluster.id, declared);
    if (reserved !== undefined) out.push({ kind: 'reserved-id', cluster: cluster.id, message: `Group "${cluster.id}" ${reserved}.` });
    return true;
  });
  out.push(...memberProblems(clusters, stages), ...clusterLoops(clusters));
  return out;
}

/** Each member of `clusters` that is missing, named twice, or held by an earlier cluster. One left out only because it
 *  would close a loop is `clusterLoops`' to report. */
function memberProblems(clusters: readonly EffectCluster[], stages: ReadonlyMap<string, EffectStage>): EffectProblem[] {
  const out: EffectProblem[] = [];
  const place = new Map(clusters.map((g, i) => [g.id, i]));
  const { parentOf } = claimClusters(clusters, (id) => stages.has(id));
  clusters.forEach((cluster, at) => {
    const twice = (member: string, message: string): EffectProblem =>
      ({ kind: 'duplicate-member', cluster: cluster.id, ...(stages.has(member) ? { stage: member } : {}), message });
    const named = new Set<string>();
    for (const member of cluster.members) {
      if (named.has(member)) {
        out.push(twice(member, `Group "${cluster.id}" names "${member}" twice.`));
        continue;
      }
      named.add(member);
      if (!stages.has(member) && !place.has(member)) {
        out.push({ kind: 'missing-member', cluster: cluster.id, message: `Group "${cluster.id}" names "${member}", which is neither a stage nor a group.` });
        continue;
      }
      const holder = parentOf.get(member);
      if (holder !== undefined && place.get(holder)! < at) {
        out.push(twice(member, `Group "${cluster.id}" names "${member}", which group "${holder}" already holds.`));
      }
    }
  });
  return out;
}

/** `ids` quoted, as a list in a sentence. */
function listed(ids: readonly string[]): string {
  const named = ids.map((id) => `"${id}"`);
  return named.length <= 2 ? named.join(' and ') : `${named.slice(0, -1).join(', ')}, and ${named.at(-1)}`;
}

/** One `wire-loop` per set of stages that feed each other. A stage that only feeds itself is a `self-wire`. */
function stageLoops(pipeline: EffectPipeline): EffectProblem[] {
  return wireLoops(pipeline).filter((loop) => loop.length > 1).map((loop) => (
    { kind: 'wire-loop', stage: loop[0]!, stages: loop, message: `Stages ${listed(loop)} feed each other in a loop, so they never run.` }));
}

/** One `cluster-loop` per set of clusters that hold each other, directly or through other clusters. */
function clusterLoops(clusters: readonly EffectCluster[]): EffectProblem[] {
  const inner = new Map(clusters.map((g) => [g.id, g.members]));
  const reach = new Map(clusters.map((g) => {
    const seen = new Set<string>();
    const todo = [...g.members];
    for (let id = todo.pop(); id !== undefined; id = todo.pop()) {
      const members = inner.get(id);
      if (members === undefined || seen.has(id)) continue;
      seen.add(id);
      todo.push(...members);
    }
    return [g.id, seen];
  }));
  const reported = new Set<string>();
  const out: EffectProblem[] = [];
  for (const g of clusters) {
    if (reported.has(g.id) || !reach.get(g.id)!.has(g.id)) continue;
    const loop = clusters.filter((h) => reach.get(g.id)!.has(h.id) && reach.get(h.id)!.has(g.id)).map((h) => h.id);
    for (const id of loop) reported.add(id);
    const message = loop.length === 1
      ? `Group ${listed(loop)} holds itself.`
      : `Groups ${listed(loop)} hold each other in a loop.`;
    out.push({ kind: 'cluster-loop', cluster: loop[0]!, clusters: loop, message });
  }
  return out;
}
