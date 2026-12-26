/**
 * Property test of the rows a menu holds values for, over random redraws: one number row shown in two submenus, each
 * place redrawn as the same entry, the other place's entry (one object shown twice), an entry captured earlier, a new
 * one, or nothing, with writes through shown and captured entries whose setters succeed, throw, or redraw first. Every
 * step checks that a shown entry is always itself (a write through it reaches its own setter), that a captured entry
 * whose row is gone writes through its own setter, that what a row holds stays inside its bounds, that a delivered
 * value is not delivered again, and, against a twin menu that never saw the writes its setters rejected, that a
 * rejected write leaves nothing behind.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createMenuController, type MenuController } from './controller';
import type { MenuEntry, MenuNumberEntry } from './entries';
import { runs, tally, timeoutFor } from './pbt.fixture';

const RUNS = 200;

/** What a place in the menu is redrawn as. */
type Place = { kind: 'absent' } | { kind: 'same' } | { kind: 'other' } | { kind: 'old'; at: number }
  | { kind: 'new'; value: number; max: number; disabled: boolean };
/** What a setter does once called: redraws the menu first, or not, then throws, or not. */
type Then = { redraw: [Place, Place] | null; throws: boolean };
type Op =
  | { kind: 'redraw'; places: [Place, Place] }
  | { kind: 'open'; at: 0 | 1 | null }
  | { kind: 'write'; through: { shown: 0 | 1 } | { captured: number }; value: number; then: Then };

const place: fc.Arbitrary<Place> = fc.oneof(
  { weight: 2, arbitrary: fc.constant({ kind: 'absent' } as const) },
  { weight: 3, arbitrary: fc.constant({ kind: 'same' } as const) },
  { weight: 1, arbitrary: fc.constant({ kind: 'other' } as const) },
  { weight: 1, arbitrary: fc.nat().map((at) => ({ kind: 'old', at }) as const) },
  { weight: 3, arbitrary: fc.record({ value: fc.constantFrom(10, 30), max: fc.constantFrom(20, 100), disabled: fc.boolean() }).map((x) => ({ kind: 'new', ...x }) as const) },
);
const places = fc.tuple(place, place);
const then: fc.Arbitrary<Then> = fc.record({ redraw: fc.option(places, { nil: null, freq: 2 }), throws: fc.boolean() });
const op: fc.Arbitrary<Op> = fc.oneof(
  { weight: 2, arbitrary: places.map((p) => ({ kind: 'redraw', places: p }) as const) },
  { weight: 1, arbitrary: fc.constantFrom<0 | 1 | null>(0, 1, null).map((at) => ({ kind: 'open', at }) as const) },
  { weight: 5, arbitrary: fc.record({
    through: fc.oneof(fc.constantFrom<0 | 1>(0, 1).map((shown) => ({ shown })), fc.nat().map((captured) => ({ captured }))),
    value: fc.constantFrom(5, 15, 25, 60, 90),
    then,
  }).map((x) => ({ kind: 'write', ...x }) as const) },
);

type Shown = [MenuNumberEntry | undefined, MenuNumberEntry | undefined];
/** One menu driven through the ops, the setter calls it made, and what its next setter call does. */
interface World { c: MenuController; calls: [number, number][]; then: { redraw: Shown | null; throws: boolean } | null }

describe('a menu\'s held number rows, over random redraws and shared entries', () => {
  it('keep a shown entry itself, a gone one its own, values in bounds, and nothing of a rejected write', async () => {
    const t = tally();
    await fc.assert(fc.property(fc.array(op, { minLength: 1, maxLength: 30 }), (ops) => {
      const ids = new WeakMap<MenuEntry, number>();
      const history: MenuNumberEntry[] = [];
      let driving: World | null = null;
      let shown: Shown = [undefined, undefined];
      const root = (s: Shown): MenuEntry[] => s.map((e, i): MenuEntry => ({
        kind: 'submenu', key: `s${i}`, label: `S${i}`, entries: e ? [e] : [],
      }));
      const draw = (w: World, next: Shown) => { w.c.setEntries(root(next)); shown = next; };
      const make = (value: number, max: number, disabled: boolean): MenuNumberEntry => {
        const id = history.length;
        const e: MenuNumberEntry = {
          kind: 'number', key: 'k', label: 'K', value, min: 0, max, ...(disabled ? { disabled: true } : {}),
          set: (v) => {
            const w = driving!;
            w.calls.push([id, v]);
            const next = w.then;
            w.then = null;
            if (next?.redraw) draw(w, next.redraw);
            if (next?.throws) throw new Error('rejected');
          },
        };
        ids.set(e, id);
        history.push(e);
        return e;
      };
      const resolve = (ps: [Place, Place]): Shown => ps.map((p, i) => {
        switch (p.kind) {
          case 'absent': return undefined;
          case 'same': return shown[i];
          case 'other': return shown[1 - i];
          case 'old': return history[p.at % history.length];
          case 'new': return make(p.value, p.max, p.disabled);
        }
      }) as Shown;
      const first = make(10, 100, false);
      shown = [first, first];
      const world = (): World => ({ c: createMenuController({ entries: root(shown), onClose: () => {} }), calls: [], then: null });
      const real = world(), twin = world();
      const drive = <R>(w: World, fn: () => R): R => {
        driving = w;
        try { return fn(); } finally { driving = null; w.then = null; }
      };
      const agree = () => {
        for (const e of history) expect(real.c.numberValue(e)).toBe(twin.c.numberValue(e));
        for (const e of shown) {
          if (!e) continue;
          const v = real.c.numberValue(e)!;
          if (v !== e.value) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(e.max!); }
        }
      };
      for (const o of ops) {
        if (o.kind === 'redraw') {
          const next = resolve(o.places);
          for (const w of [real, twin]) drive(w, () => draw(w, next));
          t.count('redraw');
        } else if (o.kind === 'open') {
          for (const w of [real, twin]) drive(w, () => { if (o.at === null) w.c.collapse(0); else w.c.press(0, o.at); });
        } else {
          const e = 'shown' in o.through ? shown[o.through.shown] : history[o.through.captured % history.length];
          if (!e) continue;
          const onScreen = shown.includes(e);
          const gone = shown.every((x) => x === undefined);
          const before = shown;
          const redraw = o.then.redraw ? resolve(o.then.redraw) : null;
          const n = real.calls.length;
          real.then = { redraw, throws: o.then.throws };
          const threw = drive(real, () => {
            try { real.c.setNumber(e, o.value); return false; } catch { return true; }
          });
          const called = real.calls.slice(n);
          expect(threw).toBe(o.then.throws && called.length > 0);
          if (called.length) {
            const to = called[0]![0];
            // A shown entry, and one whose row is gone everywhere, is itself; any other writes through its own setter
            // or the setter of a row shown in its place.
            if (onScreen || gone) expect(to).toBe(ids.get(e));
            else expect(to === ids.get(e) || before.some((x) => x !== undefined && ids.get(x) === to)).toBe(true);
            t.count(onScreen ? 'wrote shown' : gone ? 'wrote gone' : 'wrote captured');
          }
          // The twin takes the write only where the setter took it, and the setter's redraw either way.
          if (threw) {
            drive(twin, () => { if (redraw) draw(twin, redraw); });
            t.count('rejected');
          } else {
            const m = twin.calls.length;
            twin.then = { redraw, throws: false };
            drive(twin, () => twin.c.setNumber(e, o.value));
            expect(twin.calls.slice(m)).toEqual(called);
          }
          if (called.length && !threw && !redraw && real.c.numberValue(e) === o.value) {
            // Delivered: the same value again is no change.
            const k = real.calls.length;
            for (const w of [real, twin]) drive(w, () => w.c.setNumber(e, o.value));
            expect(real.calls.length).toBe(k);
            t.count('delivered once');
          }
        }
        agree();
      }
    }), runs(RUNS));
    for (const what of ['redraw', 'wrote shown', 'wrote captured', 'rejected', 'delivered once']) t.atLeast(what, RUNS / 10);
    t.atLeast('wrote gone', RUNS / 25);
  }, timeoutFor(RUNS, 10));
});
