/**
 * A property test of how a condition is drawn as a flow: over random conditions, each test is drawn and reached
 * from the start exactly when evaluating the condition can reach it, the last box exactly when the condition can
 * hold, and no path is drawn twice. Each test box stands for a truth of its own.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { PrefCondition, PrefGroup, PrefTest } from '@weasel-js/prefs';
import { runs, timeoutFor } from '@weasel-js/prefs-schema/testing/pbt.fixture';
import { CONDITION_FLOW_END, CONDITION_FLOW_START, prefConditionFlow, type ConditionFlow } from './conditionFlow';

const RUNS = 400;
const MOST_TESTS = 12;
const SCHEMA: PrefGroup = { name: 'Root', children: {} };

const test = fc.nat({ max: 3 }).map((i) => ({ path: `t${i}`, is: true }) as unknown as PrefTest);
const condition = fc.letrec<{ c: PrefCondition }>((tie) => ({
  c: fc.oneof({ depthSize: 'small' },
    { arbitrary: test as fc.Arbitrary<PrefCondition>, weight: 3 },
    { arbitrary: tie('c').map((c) => ({ not: c }) as PrefCondition), weight: 2 },
    { arbitrary: fc.array(tie('c'), { maxLength: 3 }).map((all) => ({ all }) as PrefCondition), weight: 1 },
    { arbitrary: fc.array(tie('c'), { maxLength: 3 }).map((any) => ({ any }) as PrefCondition), weight: 1 }),
})).c;

/** The boxes reached from the start: a cluster's `enter` box once a path reaches the cluster. */
function reached(flow: ConditionFlow): Set<string> {
  const out = new Set<string>();
  const queue = [CONDITION_FLOW_START];
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    if (id.startsWith('not:')) queue.push(`open:${id.slice(4)}`);
    for (const e of flow.edges) if (e.from === id) queue.push(e.to);
  }
  return out;
}

/**
 * What evaluating `c` under `truth` reaches, as box ids, and whether it holds. The parts of an `all` are evaluated
 * until one fails; every part of an `any` is a way in, so each is evaluated.
 */
function evaluate(c: PrefCondition, at: string, drawn: ReadonlySet<string>, truth: ReadonlyMap<string, boolean>, seen: Set<string>): boolean {
  const id = `test:${at}`;
  if (drawn.has(id) || 'path' in c) {
    seen.add(id);
    return truth.get(id) ?? false;
  }
  if (c.not !== undefined) return !evaluate(c.not, `${at}.not`, drawn, truth, seen);
  if (c.all !== undefined) return c.all.every((p, i) => evaluate(p, `${at}.${i}`, drawn, truth, seen));
  let holds = false;
  (c.any ?? []).forEach((p, i) => { holds = evaluate(p, `${at}.${i}`, drawn, truth, seen) || holds; });
  return holds;
}

describe('a condition as a flow, over random conditions', () => {
  it('draws and reaches each test exactly when evaluation can, the end exactly when it can hold, and no path twice', async () => {
    await fc.assert(fc.property(condition, (c) => {
      const flow = prefConditionFlow(c, SCHEMA);
      const tests = flow.nodes.map((n) => n.id).filter((id) => id.startsWith('test:'));
      fc.pre(tests.length <= MOST_TESTS);
      const edges = flow.edges.map((e) => `${e.from}>${e.to}`);
      expect(new Set(edges).size).toBe(edges.length);
      const drawn = new Set(tests);
      const seen = new Set<string>();
      let holds = false;
      for (let m = 0; m < 1 << tests.length; m++) {
        const truth = new Map(tests.map((id, i) => [id, ((m >> i) & 1) === 1]));
        holds = evaluate(c, '0', drawn, truth, seen) || holds;
      }
      const graph = reached(flow);
      expect([...seen].sort()).toEqual(tests.filter((id) => graph.has(id)).sort());
      expect(tests.filter((id) => !graph.has(id))).toEqual([]);
      expect(graph.has(CONDITION_FLOW_END)).toBe(holds);
    }), runs(RUNS));
  }, timeoutFor(RUNS, 2));
});
