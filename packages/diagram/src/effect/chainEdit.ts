/** The main line as a sequence that can be reordered: which ports carry the
 *  signal between neighbors, and the rewiring that moves a stage along it. */
import { isNoopDrop, moveItems } from '@weasel-js/ui-input';
import { drawableWires, isControl } from './draw';
import { canWire, inputFed, nextWireId, pruneRoutes, takesMany } from './edit';
import { mainChain } from './mainChain';
import { runOrder } from './runner/order';
import type { EffectDoc, EffectPipeline, EffectPort, EffectWire } from './types';

/** How the stages of a chain are joined. */
export interface ChainLinks {
  /** By stage id: the input the main signal arrives on. */
  mainIn: ReadonlyMap<string, string>;
  /** By stage id: the output the main signal leaves by. */
  mainOut: ReadonlyMap<string, string>;
  /** By `k`: the index into `pipeline.wires` of the wire from `chain[k]` to
   *  `chain[k + 1]`, or `undefined` where no data wire joins them. */
  between: readonly (number | undefined)[];
}

/** The first data wire from each chain stage to the next, and the ports it joins. */
export function chainLinks(pipeline: EffectPipeline, chain: readonly string[]): ChainLinks {
  const at = new Map(chain.map((id, i) => [id, i]));
  const mainIn = new Map<string, string>();
  const mainOut = new Map<string, string>();
  const between: (number | undefined)[] = Array.from({ length: Math.max(0, chain.length - 1) }, () => undefined);
  for (const d of drawableWires(pipeline)) {
    if (isControl(pipeline, d.type)) continue;
    const a = at.get(d.wire.from.stage);
    if (a === undefined || at.get(d.wire.to.stage) !== a + 1 || between[a] !== undefined) continue;
    between[a] = d.index;
    mainOut.set(d.wire.from.stage, d.wire.from.port);
    mainIn.set(d.wire.to.stage, d.wire.to.port);
  }
  return { mainIn, mainOut, between };
}

type Ref = { stage: string; port: string };

const portsOf = (p: EffectPipeline, stage: string, side: 'inputs' | 'outputs'): readonly EffectPort[] =>
  p.stages.find((s) => s.id === stage)?.[side] ?? [];

/**
 * The doc with `stage`, which must be on `mainChain`, moved to gap `to` of
 * that chain: 0 before its first stage, `chain.length` after its last. Its
 * main input and output wires come off and its old neighbors are wired to
 * each other; the wire between its new neighbors comes off and it is wired
 * between them. Side wires, control wires, and params stay with it. `null`
 * where a new wire would join unlike types or a fed input, where `to` leaves
 * it where it is, where the rewired pipeline's main line would not read in
 * the new order, or where the wires would close a loop, whose stages never run.
 */
export function moveInChain(doc: EffectDoc, stage: string, to: number): EffectDoc | null {
  return moveRunInChain(doc, stage, stage, to);
}

/**
 * `moveInChain` for the chain stages from `first` to `last`, which move as
 * one: the wires inside the run stay, and it is rewired at its ends. `null`
 * also where `last` comes before `first`, or `to` falls inside the run.
 */
export function moveRunInChain(doc: EffectDoc, first: string, last: string, to: number): EffectDoc | null {
  const p = doc.pipeline;
  const chain = mainChain(p);
  const i = chain.indexOf(first);
  const j = chain.indexOf(last);
  const run = Array.from({ length: j - i + 1 }, (_, k) => i + k);
  if (i < 0 || j < i || !Number.isInteger(to) || to < 0 || to > chain.length || isNoopDrop(run, to, chain.length)) return null;
  const { mainIn, mainOut, between } = chainLinks(p, chain);
  const wIn = i > 0 ? between[i - 1] : undefined;
  const wOut = j < chain.length - 1 ? between[j] : undefined;
  const wAB = to > 0 && to < chain.length ? between[to - 1] : undefined;
  const gone = new Set([wIn, wOut, wAB].filter((k): k is number => k !== undefined));
  const kept = p.wires.filter((_, k) => !gone.has(k));
  const open = (ref: Ref) => takesMany(p, ref) || !kept.some((w) => w.to.stage === ref.stage && w.to.port === ref.port);
  const candidates = (stage: string, side: 'inputs' | 'outputs', fixed: string | undefined) =>
    portsOf(p, stage, side).filter((port) => !isControl(p, port.type) && (fixed === undefined || fixed === port.id));
  const joints = (reuse: number | undefined, source: string, target: string, output?: string, input?: string): Joint[] =>
    candidates(source, 'outputs', output).flatMap((out) => candidates(target, 'inputs', input).flatMap((into) => {
      const from = { stage: source, port: out.id };
      const to = { stage: target, port: into.id };
      return open(to) && canWire(p, from, to) ? [{ reuse, from, to }] : [];
    }));

  const bridge: Joint[] = [];
  const prev = chain[i - 1];
  const next = chain[j + 1];
  if (prev !== undefined && next !== undefined) bridge.push({ reuse: wIn, from: p.wires[wIn!]!.from, to: p.wires[wOut!]!.to });
  const a = chain[to - 1];
  const b = chain[to];
  const aKnown = a === undefined ? undefined : wAB !== undefined ? p.wires[wAB]!.from.port : mainOut.get(a);
  const bKnown = b === undefined ? undefined : wAB !== undefined ? p.wires[wAB]!.to.port : mainIn.get(b);
  const before = a === undefined ? [null] : joints(wAB, a, first, aKnown, mainIn.get(first));
  const after = b === undefined ? [null] : joints(wOut, last, b, mainOut.get(last), bKnown);
  const want = moveItems(chain, run, to);
  const looped = new Set(runOrder(p).cyclic);
  for (const left of before) {
    for (const right of after) {
      const made = [...bridge, ...[left, right].filter((joint) => joint !== null)];
      const moved = rewireChain(doc, gone, kept, made, want, looped);
      if (moved !== null) return moved;
    }
  }
  return null;
}

type Joint = { reuse: number | undefined; from: Ref; to: Ref };

function rewireChain(
  doc: EffectDoc, gone: ReadonlySet<number>, kept: readonly EffectWire[], made: readonly Joint[], want: readonly string[],
  looped: ReadonlySet<string>,
): EffectDoc | null {
  const p = doc.pipeline;
  if (made.some((m) => !canWire(p, m.from, m.to) || inputFed(p, kept, m.from, m.to))) return null;
  if (new Set(made.map((m) => JSON.stringify([m.to.stage, m.to.port]))).size !== made.length) return null;

  const wires: EffectWire[] = p.wires.flatMap((w, k) => {
    if (!gone.has(k)) return [w];
    const m = made.find((x) => x.reuse === k);
    return m === undefined ? [] : [{ ...w, from: m.from, to: m.to }];
  });
  // Pruned before minting: a freed id may be minted again, and the new wire must not inherit the old one's route or label.
  const pruned = pruneRoutes({ ...doc, pipeline: { ...p, wires } }, [...gone].flatMap((k) => p.wires[k]!.id ?? []));
  for (const m of made) {
    if (m.reuse !== undefined) continue;
    wires.push({ id: nextWireId({ ...p, wires }), from: m.from, to: m.to });
  }
  const pipeline = { ...p, wires };
  if (runOrder(pipeline).cyclic.some((id) => !looped.has(id))) return null;
  const got = mainChain(pipeline);
  if (got.length !== want.length || got.some((id, k) => id !== want[k])) return null;
  return { ...pruned, pipeline };
}

/** Whether `moveInChain` would make the move. */
export function canMoveInChain(doc: EffectDoc, stage: string, to: number): boolean {
  return moveInChain(doc, stage, to) !== null;
}
