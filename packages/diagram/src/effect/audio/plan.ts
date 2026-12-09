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

/** The input a bypassed stage carries on: its first fed one of the type its first output sends, else, with none of
 *  that type, its first fed one. */
function throughPort(stage: EffectStage, fed: (port: string) => boolean): string | undefined {
  const inputs = stage.inputs ?? [];
  const sent = stage.outputs?.[0]?.type;
  const typed = inputs.filter((i) => i.type === sent);
  return (typed.length > 0 ? typed : inputs).find((i) => fed(i.id))?.id;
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

  /** The planned nodes whose sound leaves each stage: itself, or what a bypassed stage carries on. */
  const origins = new Map<string, readonly string[]>();
  const edges = new Map<string, PlanEdge>();

  for (const id of order) {
    const stage = stages.get(id);
    if (stage === undefined) continue;
    const isOutput = stage.type === OUTPUT_TYPE;
    const bypassed = stage.bypassed === true && !isOutput;
    const into = played.filter((w) => w.to.stage === id && origins.has(w.from.stage));
    const through = bypassed ? throughPort(stage, (port) => into.some((w) => w.to.port === port)) : undefined;
    const wires = bypassed ? into.filter((w) => w.to.port === through) : into;
    const crowded = (stage.inputs ?? []).find((p) => p.many !== true && wires.filter((w) => w.to.port === p.id).length > 1);
    if (crowded !== undefined) {
      setOwn(errors, id, `input "${crowded.id}" takes one wire, and more play into it`);
      continue;
    }
    const fed = wires.flatMap((w) => origins.get(w.from.stage)!.map((from) => ({ from, port: w.to.port })));
    if ((stage.inputs?.length ?? 0) > 0 && fed.length === 0) continue;

    if (bypassed) {
      origins.set(id, [...new Set(fed.map((f) => f.from))]);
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
      origins.set(id, [id]);
    }
    for (const f of fed) {
      const edge: PlanEdge = { from: f.from, to: isOutput ? { output: true } : { node: id, port: f.port } };
      edges.set(edgeKey(edge), edge);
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
