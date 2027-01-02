import { minOf } from '@weasel-js/geom';
import type { EffectInputPort, EffectPipeline, EffectPort, EffectWire } from '../types';
import { uniqueStages } from '../unique';

/** The order a run evaluates stages in, and the stages it never can. */
export interface RunOrder {
  /** Every stage outside a cycle, each after every stage that feeds it. */
  order: string[];
  /** The stages on a cycle of wires, in stage order. */
  cyclic: string[];
}

/** A wire that carries a value, with the ports it joins. */
export interface CarryingWire {
  wire: EffectWire;
  from: EffectPort;
  to: EffectInputPort;
}

/** The wires that run from an output a stage has to an input a stage has, in the pipeline's order. A run follows no
 *  other. Whether the two ports' types agree is not asked. */
export function carryingWires(pipeline: EffectPipeline): CarryingWire[] {
  const stages = new Map(uniqueStages(pipeline).map((s) => [s.id, s]));
  return pipeline.wires.flatMap((wire) => {
    const from = stages.get(wire.from.stage)?.outputs?.find((p) => p.id === wire.from.port);
    const to = stages.get(wire.to.stage)?.inputs?.find((p) => p.id === wire.to.port);
    return from === undefined || to === undefined ? [] : [{ wire, from, to }];
  });
}

/** The stages' ids in the pipeline's order, and by index, the stages each one's {@link carryingWires} lead to. */
function wireGraph(pipeline: EffectPipeline): { ids: string[]; next: number[][] } {
  const ids = uniqueStages(pipeline).map((s) => s.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  const next = ids.map(() => [] as number[]);
  for (const { wire } of carryingWires(pipeline)) next[index.get(wire.from.stage)!]!.push(index.get(wire.to.stage)!);
  return { ids, next };
}

/** Each loop of wires, data and control alike, as the stages on it in the pipeline's order; loops that share a stage
 *  are one. A stage wired to itself and on no other loop is a loop of one. */
export function wireLoops(pipeline: EffectPipeline): string[][] {
  const { ids, next } = wireGraph(pipeline);
  return cycles(next).map((loop) => loop.map((i) => ids[i]!));
}

/** The stages topologically over data and control wires alike, stable by
 *  stage order: of the stages ready to go, the earliest goes first. Only the
 *  wires {@link carryingWires} answers count. A stage on a cycle is left out, and
 *  so are its wires. */
export function runOrder(pipeline: EffectPipeline): RunOrder {
  const { ids, next } = wireGraph(pipeline);
  const onCycle = ids.map(() => false);
  for (const loop of cycles(next)) for (const i of loop) onCycle[i] = true;

  const waiting = ids.map(() => 0);
  for (let a = 0; a < ids.length; a++) {
    if (!onCycle[a]) for (const b of next[a]!) if (!onCycle[b]) waiting[b]!++;
  }
  const ready = new Set(ids.flatMap((_, i) => (!onCycle[i] && waiting[i] === 0 ? [i] : [])));
  const order: string[] = [];
  while (ready.size > 0) {
    const i = minOf(ready);
    ready.delete(i);
    order.push(ids[i]!);
    for (const b of next[i]!) if (!onCycle[b] && --waiting[b]! === 0) ready.add(b);
  }
  return { order, cyclic: ids.filter((_, i) => onCycle[i]) };
}

/** The vertices on cycles, as strongly connected components: each of more than
 *  one vertex, or one wired to itself. Ascending, by first vertex. Tarjan's algorithm. */
function cycles(next: readonly (readonly number[])[]): number[][] {
  const n = next.length;
  const low = new Array<number>(n).fill(-1);
  const seen = new Array<number>(n).fill(-1);
  const onStack = new Array<boolean>(n).fill(false);
  const found: number[][] = [];
  const stack: number[] = [];
  let counter = 0;
  const frames: Array<{ vertex: number; edge: number }> = [];
  const enter = (v: number): void => {
    seen[v] = low[v] = counter++;
    stack.push(v);
    onStack[v] = true;
    frames.push({ vertex: v, edge: 0 });
  };
  const finish = (v: number): void => {
    if (low[v] !== seen[v]) return;
    const component: number[] = [];
    let w: number;
    do {
      w = stack.pop()!;
      onStack[w] = false;
      component.push(w);
    } while (w !== v);
    if (component.length > 1 || next[v]!.includes(v)) found.push(component.sort((a, b) => a - b));
  };
  for (let root = 0; root < n; root++) {
    if (seen[root] !== -1) continue;
    enter(root);
    while (frames.length > 0) {
      const frame = frames.at(-1)!;
      const v = frame.vertex;
      const w = next[v]![frame.edge++];
      if (w === undefined) {
        finish(v);
        frames.pop();
        const parent = frames.at(-1)?.vertex;
        if (parent !== undefined) low[parent] = Math.min(low[parent]!, low[v]!);
      } else if (seen[w] === -1) {
        enter(w);
      } else if (onStack[w]) {
        low[v] = Math.min(low[v]!, seen[w]!);
      }
    }
  }
  return found.sort((a, b) => a[0]! - b[0]!);
}
