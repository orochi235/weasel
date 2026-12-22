/**
 * Property tests of `createControlEdits`: random runs of edits against owners that echo, round, ignore, or decline
 * what they are sent, with holds, changes of owner, lost targets, and outside writes in between.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { deepEqual } from '@weasel-js/registry';
import { runs, tally, timeoutFor } from './pbt.fixture';
import { createControlEdits, type Edit, type EditPart } from './controlEdits';

const RUNS = 500;

/** Two numbers an edit can change, either of which can go, and a third it never touches. */
interface Value { a?: number; b?: number; other: number }
type Field = 'a' | 'b';
type Owner = 'echoes' | 'rounds' | 'ignores' | 'declines';

const field = (key: Field): EditPart<Value, number> => ({ read: (v) => v[key], write: (v, part) => ({ ...v, [key]: part }) });

type Command =
  | { do: 'begin'; field: Field }
  | { do: 'input' | 'draft' | 'commit'; at: number }
  | { do: 'commitHere' | 'cancel' | 'hold' | 'release' | 'rebind' }
  | { do: 'remove'; field: Field }
  | { do: 'write'; field: Field | 'other'; at: number }
  | { do: 'step'; field: Field; at: number };

const at = fc.integer({ min: 0, max: 12 }).map((n) => n / 2);
const anyField = fc.constantFrom<Field>('a', 'b');
const command: fc.Arbitrary<Command> = fc.oneof(
  { weight: 6, arbitrary: anyField.map((f): Command => ({ do: 'begin', field: f })) },
  { weight: 10, arbitrary: at.map((n): Command => ({ do: 'input', at: n })) },
  { weight: 2, arbitrary: at.map((n): Command => ({ do: 'draft', at: n })) },
  { weight: 4, arbitrary: at.map((n): Command => ({ do: 'commit', at: n })) },
  { weight: 4, arbitrary: fc.constantFrom<Command>({ do: 'commitHere' }, { do: 'cancel' }, { do: 'hold' }, { do: 'release' }, { do: 'rebind' }) },
  { weight: 1, arbitrary: anyField.map((f): Command => ({ do: 'remove', field: f })) },
  { weight: 3, arbitrary: fc.tuple(fc.constantFrom<Field | 'other'>('a', 'b', 'other'), at).map(([f, n]): Command => ({ do: 'write', field: f, at: n })) },
  { weight: 2, arbitrary: fc.tuple(anyField, at).map(([f, n]): Command => ({ do: 'step', field: f, at: n })) },
);

interface Sent { kind: 'input' | 'change' | 'cancel'; value?: Value; owner: number; other: number }

/** An owner holding a value, whose log is everything its edits sent. */
function ownerOf(owner: Owner, previews: boolean) {
  const state = { value: { a: 1, b: 2, other: 0 } as Value, refuses: false, id: 0 };
  const log: Sent[] = [];
  const keep = (next: Value): void => {
    if (owner === 'echoes') state.value = next;
    if (owner === 'rounds') state.value = { ...next, ...(next.a === undefined ? {} : { a: Math.round(next.a) }), ...(next.b === undefined ? {} : { b: Math.round(next.b) }) };
  };
  const put = (kind: Sent['kind'], value?: Value): void => { log.push({ kind, value, owner: state.id, other: state.value.other }); };
  const edits = createControlEdits<Value>({
    value: () => state.value,
    callbacks: () => ({
      onInput: previews ? (v) => { put('input', v); if (owner !== 'declines') keep(v); } : undefined,
      onChange: (v) => { put('change', v); keep(v); },
      onCancel: () => put('cancel'),
    }),
    refuses: () => state.refuses,
    redraw: () => {},
  });
  return { state, log, edits };
}

describe('createControlEdits — model', () => {
  it('ends each edit once, puts back its exact start, keeps the owner\'s other changes, and runs one at a time', async () => {
    const t = tally();
    await fc.assert(fc.property(
      fc.constantFrom<Owner>('echoes', 'rounds', 'ignores', 'declines'), fc.boolean(), fc.array(command, { minLength: 15, maxLength: 40 }),
      (kind, previews, commands) => {
        const { state, log, edits } = ownerOf(kind, previews);
        // The open edit as the model has it: what it edits, whether it had an input, and where its log begins.
        let open: { edit: Edit<number>; field: Field; start: number | undefined; since: number } | null = null;

        const check = (from: number): void => {
          const sent = log.slice(from);
          for (const s of sent) if (s.value) expect(s.value.other).toBe(s.other);
          if (!open) return;
          const mine = log.slice(open.since);
          const ends = mine.filter((s) => s.kind !== 'input');
          if (open.edit.open) {
            expect(edits.active).toBe(true);
            expect(ends).toEqual([]);
            return;
          }
          expect(edits.active).toBe(false);
          expect(ends).toHaveLength(open.start === undefined ? 0 : 1);
          const end = ends[0];
          if (end) {
            expect(mine.at(-1)).toBe(end);
            t.count(end.kind);
            if (end.kind === 'change') expect(deepEqual(end.value![open.field], open.start)).toBe(false);
            else if (mine.length > 1 && state.value[open.field] !== undefined) {
              expect(mine.at(-2)!.value![open.field]).toBe(open.start);
              t.count('put back');
            }
          } else expect(mine).toEqual([]);
          open = null;
        };

        for (const c of commands) {
          const from = log.length;
          const held = open;
          const starts = (): void => { if (held && held.edit.open) held.start ??= state.value[held.field]; };
          if (c.do === 'begin') {
            const edit = edits.begin(field(c.field));
            if (held || state.refuses || state.value[c.field] === undefined) expect(edit).toBeNull();
            else {
              expect(edit).not.toBeNull();
              open = { edit: edit!, field: c.field, start: undefined, since: log.length };
            }
          } else if (c.do === 'input') { starts(); held?.edit.input(c.at); }
          else if (c.do === 'draft') { starts(); held?.edit.draft(c.at); }
          else if (c.do === 'commit') {
            if (held && held.start === undefined && c.at !== state.value[held.field]) starts();
            held?.edit.commit(c.at);
          } else if (c.do === 'commitHere') held?.edit.commit();
          else if (c.do === 'cancel') held?.edit.cancel();
          else if (c.do === 'hold') { state.refuses = true; edits.sync(); }
          else if (c.do === 'release') state.refuses = false;
          else if (c.do === 'rebind') {
            edits.end();
            state.id++;
            state.value = { a: 3, b: 4, other: state.value.other };
          } else if (c.do === 'remove') {
            state.value = { ...state.value, [c.field]: undefined };
            edits.sync();
            if (held?.field === c.field && held.start !== undefined) t.count('target lost');
          } else if (c.do === 'write') {
            if (c.field === 'other' || state.value[c.field] !== undefined) state.value = { ...state.value, [c.field]: c.at };
            edits.sync();
          } else if (c.do === 'step') {
            const took = edits.step(c.at, field(c.field));
            if (held) {
              expect(took).toBe(false);
              expect(held.edit.open).toBe(true);
              expect(log.length).toBe(from);
            }
          }
          check(from);
        }
        edits.end();
        check(log.length);
      },
    ), runs(RUNS));
    for (const path of ['change', 'cancel', 'put back', 'target lost']) t.atLeast(path, RUNS / 20);
  }, timeoutFor(RUNS, 4));
});
