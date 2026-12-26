/**
 * Stateful property test of the keymap stack: random pushes, holds, releases, Escapes, inputs, swallows,
 * cascades, and closes, bare, inside raw inputs (`batch`, nested too), and from a subscriber as an input's closes
 * apply, against a model of its levels. After
 * every step the open levels, the verdict, and the change notifications must agree with the model.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { runs, tally, timeoutFor } from '../pbt.fixture';
import { createKeymapStack, KEYMAP_HOLD, type KeymapStack, type KeymapVerdict } from './keymapStack';

interface MLevel { id: string; heldBy?: string; used: boolean; opening: number; openedIn: number | null }

class Model {
  levels: MLevel[] = [];
  serial = 0;
  depth = 0;
  openings = 0;
  pending: { run: () => void; closes?: number }[] = [];
  /** What a subscriber does at the first change an input's closes make. */
  intrude: (() => void) | null = null;
  verdict: KeymapVerdict = null;

  private later(run: () => void, closes?: number): void {
    if (this.depth > 0) this.pending.push({ run, closes });
    else run();
  }
  private popTapped(): void {
    while (this.levels.length > 0 && this.levels.at(-1)!.heldBy === undefined) this.levels.pop();
  }
  private opened = (l: MLevel): boolean => this.depth > 0 && l.openedIn === this.serial;
  private settle = (passed: boolean): void => {
    for (const l of this.levels) if (l.heldBy !== undefined && !this.opened(l)) l.used = true;
    const first = this.levels.findIndex(this.opened);
    if (first === -1) { this.popTapped(); return; }
    if (!passed) return;
    // The tapped levels beneath the ones this input opened, down to the innermost held one.
    let n = first;
    while (n > 0 && this.levels[n - 1]!.heldBy === undefined) n--;
    this.levels.splice(n, first - n);
  };

  push(id: string, heldBy?: string): void {
    const at = this.levels.findIndex((l) => l.id === id);
    if (at !== -1) this.levels.splice(at);
    this.levels.push({ id, ...(heldBy !== undefined ? { heldBy } : {}), used: false, opening: ++this.openings, openedIn: this.depth > 0 ? this.serial : null });
    if (this.depth > 0) this.verdict = 'taken';
  }
  holdOpened(heldBy: string): boolean {
    let held = false;
    for (const l of this.levels) {
      if (l.openedIn === this.serial && l.heldBy === undefined) { l.heldBy = heldBy; held = true; }
    }
    return held;
  }
  release(heldBy: string): void {
    const i = this.levels.findIndex((l) => l.heldBy === heldBy);
    if (i === -1) return;
    // One leader can hold several levels: the input it went down with opened them all.
    if (this.levels.some((l) => l.heldBy === heldBy && l.used)) {
      this.levels.splice(i);
      this.popTapped();
    } else for (const l of this.levels) if (l.heldBy === heldBy) delete l.heldBy;
  }
  closeInnermost(): void {
    if (this.depth > 0) this.verdict = 'taken';
    const claimed = this.pending.map((op) => op.closes);
    const target = this.levels.filter((l) => !claimed.includes(l.opening)).at(-1);
    if (!target) return;
    this.later(() => {
      const left = this.levels.filter((l) => l.opening !== target.opening);
      if (left.length === this.levels.length) return;
      this.levels = left;
      for (const l of left) if (l.heldBy !== undefined && !this.opened(l)) l.used = true;
    }, target.opening);
  }
  inputSeen(passed = false): void {
    if (this.depth > 0) this.verdict ??= 'taken';
    this.later(() => { this.settle(passed); });
  }
  cascaded(): void {
    if (this.depth > 0) this.verdict = 'cascaded';
    this.later(() => { this.settle(true); });
  }
  swallowed(): void {
    for (const l of this.levels) if (l.heldBy !== undefined) l.used = true;
  }
  closeAll(): void {
    this.pending = [];
    this.levels = [];
  }
  begin(): void {
    if (this.depth === 0) { this.serial++; this.verdict = null; }
    this.depth++;
  }
  end(): void {
    this.depth--;
    if (this.depth > 0) return;
    this.depth = 1;
    while (this.pending.length > 0) {
      const before = JSON.stringify(this.levels);
      this.pending.shift()!.run();
      if (JSON.stringify(this.levels) === before) continue;
      const intrude = this.intrude;
      this.intrude = null;
      intrude?.();
    }
    this.depth = 0;
    this.verdict = null;
  }
}

interface Real { s: KeymapStack; notified: number }

const IDS = ['a', 'b', 'c'];
const LEADERS = ['g1', 'g2', KEYMAP_HOLD];
const t = tally();

const shown = (m: Model) => m.levels.map((l) => ({ id: l.id, ...(l.heldBy !== undefined ? { heldBy: l.heldBy } : {}), usedWhileHeld: l.used }));

function check(m: Model, r: Real, before: { version: number; open: unknown }): void {
  const open = r.s.open().map(({ id, heldBy, usedWhileHeld }) => ({ id, ...(heldBy !== undefined ? { heldBy } : {}), usedWhileHeld }));
  expect(open).toEqual(shown(m));
  expect(r.s.innermost()).toBe(r.s.open().at(-1) ?? null);
  expect(new Set(open.map((l) => l.id)).size).toBe(open.length);
  if (m.depth > 0) expect(r.s.verdict()).toBe(m.verdict);
  else expect(r.s.verdict()).toBeNull();
  expect(r.notified).toBe(r.s.getVersion());
  if (JSON.stringify(before.open) !== JSON.stringify(open)) expect(r.s.getVersion()).toBeGreaterThan(before.version);
  if (open.length > 0) t.hit('open');
  if (open.some((l) => l.heldBy !== undefined && l.usedWhileHeld)) t.hit('used');
  if (open.length > 1) t.hit('stacked');
}

type Op = { name: string; model: (m: Model) => unknown; real: (s: KeymapStack) => unknown };

const opOver = (ids: readonly string[]): fc.Arbitrary<Op> => fc.oneof(
  fc.record({ id: fc.constantFrom(...ids), held: fc.option(fc.constantFrom(...LEADERS), { nil: undefined }) }).map(({ id, held }) => ({
    name: `push(${id}${held ? `, ${held}` : ''})`,
    model: (m: Model) => m.push(id, held),
    real: (s: KeymapStack) => s.push(id, id.toUpperCase(), held !== undefined ? { heldBy: held } : {}),
  })),
  fc.constantFrom(...LEADERS).map((g) => ({ name: `holdOpened(${g})`, model: (m: Model) => m.holdOpened(g), real: (s: KeymapStack) => s.holdOpened(g) })),
  fc.constantFrom(...LEADERS).map((g) => ({ name: `release(${g})`, model: (m: Model) => m.release(g), real: (s: KeymapStack) => s.release(g) })),
  ...(['closeInnermost', 'inputSeen', 'cascaded', 'swallowed', 'closeAll'] as const).map((name) => fc.constant<Op>({
    name: `${name}()`, model: (m) => m[name](), real: (s) => s[name](),
  })),
  fc.constant<Op>({ name: 'inputSeen(true)', model: (m) => m.inputSeen(true), real: (s) => s.inputSeen(true) }),
);

/** A step: one op bare, or a raw input holding several, maybe with an input nested inside it. */
const stepOver = (ids: readonly string[]) => {
  const op = opOver(ids);
  return fc.oneof(
    op.map((o) => ({ ops: [o], batch: false, nested: [] as Op[], intrude: [] as Op[] })),
    fc.record({
      ops: fc.array(op, { minLength: 1, maxLength: 4 }), batch: fc.constant(true), nested: fc.array(op, { maxLength: 2 }),
      intrude: fc.array(op, { maxLength: 3 }),
    }),
  );
};
type Step = { ops: Op[]; batch: boolean; nested: Op[]; intrude: Op[] };

function play(steps: readonly Step[]): void {
  const m = new Model();
  const s = createKeymapStack();
  const r: Real = { s, notified: 0 };
  let intrude: (() => void) | null = null;
  s.subscribe(() => {
    r.notified++;
    const now = intrude;
    intrude = null;
    now?.();
  });
  for (const st of steps) {
    const before = { version: s.getVersion(), open: s.open().map(({ id, heldBy, usedWhileHeld }) => ({ id, ...(heldBy !== undefined ? { heldBy } : {}), usedWhileHeld })) };
    if (!st.batch) {
      const got = st.ops[0]!.real(s);
      expect(got).toEqual(st.ops[0]!.model(m));
      // Only a push restarts a level with nothing to show for it; anything else notifies on a change alone.
      const same = JSON.stringify(shown(m)) === JSON.stringify(before.open);
      if (same && !st.ops[0]!.name.startsWith('push')) expect(s.getVersion()).toBe(before.version);
    } else {
      m.begin();
      s.batch(() => {
        for (const o of st.ops) {
          expect(o.real(s)).toEqual(o.model(m));
          check(m, r, { version: -1, open: null });
        }
        if (st.nested.length > 0) {
          m.begin();
          s.batch(() => { for (const o of st.nested) expect(o.real(s)).toEqual(o.model(m)); });
          m.end();
        }
        if (st.intrude.length > 0) {
          intrude = () => { t.hit('intruded'); for (const o of st.intrude) o.real(s); };
          m.intrude = () => { for (const o of st.intrude) o.model(m); };
        }
      });
      m.end();
      expect(intrude === null).toBe(m.intrude === null);
      intrude = m.intrude = null;
    }
    check(m, r, before);
  }
}

describe('createKeymapStack', () => {
  it('keeps the levels, verdict, and notifications a model of the stack predicts', async () => {
    await fc.assert(fc.property(fc.array(stepOver(IDS), { maxLength: 25 }), play), runs(300));
    t.expectHit('open', 'used', 'stacked', 'intruded');
  }, timeoutFor(300, 5));

  it('keeps to the model through runs of up to 200 steps over ids named like Object.prototype members', async () => {
    await fc.assert(fc.property(fc.array(stepOver(['__proto__', 'toString', 'constructor', 'a']), { maxLength: 200 }), play), runs(60));
  }, timeoutFor(60, 40));
});
