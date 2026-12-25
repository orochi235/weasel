import type { GraphTarget } from '@weasel-js/audio';
import { getOwn, setOwn } from '@weasel-js/registry';
import { uniqueStages } from '../draw';
import { runOrder } from '../runner/order';
import { paramValues } from '../runner/params';
import type { EffectPipeline, EffectStage } from '../types';
import { givenNumber, type AudioSources, type AudioStageNode, type AudioStageNodes } from './nodes';

/** A node the plan builds: its stage type, its discrete settings and its numeric levels. */
export interface PlanNode {
  type: string;
  settings: Readonly<Record<string, unknown>>;
  levels: Readonly<Record<string, number>>;
}
/** A connection the plan makes, from a node to another node's port or to the graph's output. */
export interface PlanEdge { from: string; to: GraphTarget }

/** The graph an audio pipeline should play: what to build, how it connects, and which stages it left out. */
export interface LivePlan {
  nodes: Readonly<Record<string, PlanNode>>;
  /** Sorted by `edgeKey`, so equal plans compare equal. */
  edges: readonly PlanEdge[];
  /** Why a stage is not in `nodes`, by stage id. A stage left out for want of input has none. */
  errors: Readonly<Record<string, string>>;
}

/** The plan of a graph holding nothing. */
export const EMPTY_PLAN: LivePlan = { nodes: {}, edges: [], errors: {} };

const OUTPUT_TYPE = 'audio.output';

/** One string per edge, the same for equal edges. */
export const edgeKey = (e: PlanEdge): string =>
  JSON.stringify([e.from, 'output' in e.to ? null : [e.to.node, e.to.port]]);

function levelsOf(entry: AudioStageNode, params: Readonly<Record<string, unknown>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of entry.levels) {
    const given = givenNumber(id, getOwn(params, id));
    const v = given ?? (entry.levelDefaults && getOwn(entry.levelDefaults, id));
    if (typeof v === 'number') setOwn(out, id, v);
  }
  return out;
}

/** Compiles the audio stages of `pipeline`; stages of other types are ignored. */
export function livePlan(pipeline: EffectPipeline, nodes: AudioStageNodes, sources: AudioSources): LivePlan {
  const stages = new Map<string, EffectStage>();
  for (const s of uniqueStages(pipeline)) {
    if (s.type !== undefined && (Object.hasOwn(nodes, s.type) || s.type === OUTPUT_TYPE)) stages.set(s.id, s);
  }
  const portOf = (ports: EffectStage['inputs'], port: string) => (ports ?? []).find((p) => p.id === port);
  /** A wire between ports its audio stages have, of one type: the chart draws no other, and loops are judged over these alone. */
  const played = pipeline.wires.filter((w) => {
    const from = portOf(stages.get(w.from.stage)?.outputs, w.from.port);
    const to = portOf(stages.get(w.to.stage)?.inputs, w.to.port);
    return from !== undefined && to !== undefined && from.type === to.type;
  });
  const { order, cyclic } = runOrder({ ...pipeline, wires: played });
  const planNodes: Record<string, PlanNode> = {};
  const errors: Record<string, string> = {};
  for (const id of cyclic) if (stages.has(id)) setOwn(errors, id, 'on a feedback loop');

  /** The planned nodes whose sound leaves each output of each stage: the stage's own node, or what a bypassed stage
   *  carries on. An output that carries nothing has no entry. */
  const origins = new Map<string, Map<string, readonly string[]>>();
  const edges = new Map<string, PlanEdge>();

  for (const id of order) {
    const stage = stages.get(id);
    if (stage === undefined) continue;
    const isOutput = stage.type === OUTPUT_TYPE;
    const bypassed = stage.bypassed === true && !isOutput;
    // Every decision below is made from the nodes that sound into each input, not from the wires that reach it.
    const heard = new Map<string, string[]>();
    for (const w of played) {
      if (w.to.stage !== id) continue;
      const from = origins.get(w.from.stage)?.get(w.from.port);
      if (from === undefined) continue;
      const list = heard.get(w.to.port) ?? [];
      for (const n of from) if (!list.includes(n)) list.push(n);
      heard.set(w.to.port, list);
    }
    const inputs = stage.inputs ?? [];
    // A bypassed stage sends out of each output its first input of that output's type that sounds.
    const through = bypassed
      ? (stage.outputs ?? []).flatMap((o) => {
          const port = inputs.find((i) => i.type === o.type && heard.has(i.id));
          return port === undefined ? [] : [[o.id, port] as const];
        })
      : [];
    const taken = bypassed ? through.map(([, port]) => port) : inputs.filter((i) => heard.has(i.id));
    const crowded = taken.find((p) => p.many !== true && heard.get(p.id)!.length > 1);
    if (crowded !== undefined) {
      setOwn(errors, id, `input "${crowded.id}" takes one wire, and more play into it`);
      continue;
    }
    if (inputs.length > 0 && taken.length === 0) continue;

    if (bypassed) {
      origins.set(id, new Map(through.map(([out, port]) => [out, heard.get(port.id)!])));
      continue;
    }
    if (!isOutput) {
      const entry = getOwn(nodes, stage.type!)!;
      const params = paramValues(stage);
      try {
        setOwn(planNodes, id, { type: stage.type!, settings: entry.settings(params, sources), levels: levelsOf(entry, params) });
      } catch (err) {
        setOwn(errors, id, err instanceof Error ? err.message : String(err));
        continue;
      }
      origins.set(id, new Map((stage.outputs ?? []).map((o) => [o.id, [id]])));
    }
    for (const port of taken) {
      for (const from of heard.get(port.id)!) {
        const edge: PlanEdge = { from, to: isOutput ? { output: true } : { node: id, port: port.id } };
        edges.set(edgeKey(edge), edge);
      }
    }
  }
  return {
    nodes: planNodes,
    edges: [...edges.values()].sort((a, b) => {
      const [ka, kb] = [edgeKey(a), edgeKey(b)];
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    }),
    errors,
  };
}
