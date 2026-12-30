/** Which stages a pipeline's main signal runs through, and which decisions on
 *  that run only choose between going on and skipping ahead. */
import { drawableWires, isControl, kindOf, portOn, uniqueStages, type DrawableWire } from './draw';
import type { EffectPipeline, EffectStage } from './types';

/** How many stages `mainChain` walks before it stops looking past a loop. */
const WALK_BUDGET = 20_000;

/** A path as a list: its first stage, then the path on from there. */
interface Path {
  id: string;
  rest: Path | null;
  length: number;
  cut: boolean;
}

/** A stage the walk is in: what it leads to, how many of those it has walked, and the longest path found on from it. */
interface Step {
  id: string;
  next: readonly string[];
  k: number;
  tail: Path | null;
  cut: boolean;
}

const lengthOf = (p: Path | null): number => p?.length ?? 0;

function holds(p: Path | null, id: string): boolean {
  for (let at = p; at !== null; at = at.rest) if (at.id === id) return true;
  return false;
}

/** Stage ids of the longest path over data wires, sources first. */
export function mainChain(pipeline: EffectPipeline): string[] {
  const next = new Map<string, string[]>();
  for (const d of drawableWires(pipeline)) {
    if (isControl(pipeline, d.type)) continue;
    next.set(d.wire.from.stage, [...(next.get(d.wire.from.stage) ?? []), d.wire.to.stage]);
  }
  // A path from a stage that met no stage on the walk holds for any walk, so
  // it is kept; one cut short by a loop depends on the walk and is found again
  // from each, until `budget` stages have been walked, after which every path
  // is kept, so a dense loop answers a long path rather than the longest.
  // The walk keeps its own stack, so a chain of any length fits in it, and a
  // path is a list sharing the tail it was built on rather than a copy.
  const best = new Map<string, Path>();
  const walking = new Set<string>();
  let budget = WALK_BUDGET;
  const from = (root: string): { path: Path | null; cut: boolean } => {
    const stack: Step[] = [];
    let answer: { path: Path | null; cut: boolean } | undefined;
    const enter = (id: string) => {
      const known = best.get(id);
      // A stage already on the path closes a loop; the path stops there.
      if (known !== undefined || walking.has(id)) {
        answer = known !== undefined ? { path: known, cut: known.cut } : { path: null, cut: true };
        return;
      }
      budget--;
      walking.add(id);
      stack.push({ id, next: next.get(id) ?? [], k: 0, tail: null, cut: false });
    };
    enter(root);
    while (stack.length > 0) {
      const top = stack[stack.length - 1]!;
      if (answer !== undefined) {
        top.cut ||= answer.cut;
        // Only a path kept past the budget can hold a stage still being walked:
        // short of it, a path through a loop is cut and never kept.
        if (lengthOf(answer.path) > lengthOf(top.tail) && (budget > 0 || !answer.path?.cut || !holds(answer.path, top.id))) top.tail = answer.path;
        answer = undefined;
      }
      if (top.k < top.next.length) {
        enter(top.next[top.k++]!);
        continue;
      }
      stack.pop();
      walking.delete(top.id);
      const path: Path = { id: top.id, rest: top.tail, length: lengthOf(top.tail) + 1, cut: top.cut };
      if (!top.cut || budget <= 0) best.set(top.id, path);
      answer = { path, cut: top.cut };
    }
    return answer!;
  };
  let longest: Path | null = null;
  for (const stage of uniqueStages(pipeline)) {
    const { path } = from(stage.id);
    if (lengthOf(path) > lengthOf(longest)) longest = path;
  }
  const out: string[] = [];
  for (let p = longest; p !== null; p = p.rest) out.push(p.id);
  return out;
}

export interface Skip {
  decision: EffectStage;
  /** The wire into the decision, from the chain stage before it. */
  into: DrawableWire;
  /** The exit that goes on to the next chain stage. */
  through: DrawableWire;
  /** The exit that lands further along the chain. */
  skip: DrawableWire;
}

/** The decisions on `line` that only choose between going on and skipping ahead,
 *  and sit between ordinary stages: one next to another decision stays a symbol.
 *  A decision only passes its input on when its two exits leave from different
 *  outputs and carry one unchanged data type at every end. An authored label
 *  on the incoming wire also keeps the symbol so that label stays visible. */
export function skipDecisions(pipeline: EffectPipeline, line: readonly string[]): Skip[] {
  const wires = drawableWires(pipeline);
  const stages = new Map(uniqueStages(pipeline).map((s) => [s.id, s]));
  const out: Skip[] = [];
  line.forEach((id, i) => {
    const decision = stages.get(id);
    if (decision === undefined || kindOf(decision) !== 'decision' || i === 0) return;
    if ((decision.inputs ?? []).length !== 1 || (decision.outputs ?? []).length !== 2) return;
    const entering = wires.filter((d) => d.wire.to.stage === id);
    const leaving = wires.filter((d) => d.wire.from.stage === id);
    if (entering.length !== 1 || leaving.length !== 2 || entering[0]!.wire.from.stage !== line[i - 1]) return;
    const into = entering[0]!;
    if (into.wire.label !== undefined || decision.inputs?.[0]?.type !== into.type) return;
    const through = leaving.find((d) => d.wire.to.stage === line[i + 1]);
    const skip = leaving.find((d) => d !== through && line.indexOf(d.wire.to.stage) > i + 1);
    const ordinary = (s: EffectStage | undefined) => s !== undefined && kindOf(s) !== 'decision';
    if (!ordinary(stages.get(line[i - 1]!)) || !ordinary(through?.toStage) || !ordinary(skip?.toStage)) return;
    if (through === undefined || skip === undefined || through.wire.from.port === skip.wire.from.port) return;
    const passes = (d: DrawableWire) => d.type === into.type && !isControl(pipeline, d.type);
    if (![through, skip].every((d) => passes(d) && portOn(d.toStage, d.wire.to.port)?.type === into.type)) return;
    out.push({ decision, into, through, skip });
  });
  return out;
}
