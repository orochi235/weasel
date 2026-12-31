import { describe, expect, it } from 'vitest';
import { bagOf, lossReporter, lossesOf, readsKey, vocabulary, type Coverage, type CoverageByKind, type KeyRule, type SharedLosses } from './coverage';
import { Warnings } from '../signals/warnings';
import type { Samples } from '../testing/sweepCoverage';

interface Box { id: string; pad?: number; tags?: readonly string[] }

describe('lossesOf', () => {
  const TABLE: Coverage<Box> = {
    id: 'kept',
    pad: { lost: 'Padding was dropped.', unless: (v, box) => v === 8 || box.id === 'bare' },
    tags: { lost: (v) => `${v.length} tags were dropped.` },
  };

  it('gives each lost field an item sets, less those excused', () => {
    expect(lossesOf(TABLE, { id: 'a', pad: 4, tags: ['x', 'y'] })).toEqual([
      { field: 'pad', lost: 'Padding was dropped.' }, { field: 'tags', lost: '2 tags were dropped.' },
    ]);
    expect(lossesOf(TABLE, { id: 'a', pad: 8 })).toEqual([]);
    expect(lossesOf(TABLE, { id: 'bare', pad: 4 })).toEqual([]);
  });
});

describe('a key rule', () => {
  it('may be excused by what the file sets beside it, a key it does not name included', () => {
    const keys = vocabulary({ fill: 'read', behind: { lost: 'Boxes were left out.', unless: (v, get) => v === get('fill') || get('other') === '1' } });
    const said = (...pairs: [string, string][]) => {
      const warnings = new Warnings();
      bagOf(keys, pairs, (v) => v, warnings, 'Unknown');
      return warnings.all().filter((w) => !w.startsWith('Unknown'));
    };
    expect(said(['behind', 'red'], ['fill', 'blue'])).toEqual(['Boxes were left out.']);
    expect(said(['behind', 'red'], ['fill', 'red'])).toEqual([]);
    expect(said(['behind', 'red'], ['other', '1'])).toEqual([]);
  });
});

describe('lossReporter', () => {
  it('gives a sentence that is always the same once over many items, and one made from its value each time', () => {
    const table: Coverage<Box> = { id: { lost: 'Spacing.', unless: (v) => v === '' }, pad: { lost: 'Spacing.' }, tags: { lost: (v) => `${v.length} tags.` } };
    const said: string[] = [];
    const report = lossReporter(table, (m) => said.push(m));
    for (const item of [{ id: '' }, { id: 'a', pad: 1, tags: ['x'] }, { id: 'b', pad: 2, tags: ['x', 'y'] }]) report(item);
    expect(said).toEqual(['Spacing.', '1 tags.', '2 tags.']);
  });
});

it('a value a lost rule carries is reported by nothing, as one its `unless` excuses is not', () => {
  const table: Coverage<{ pad?: number }> = { pad: { lost: 'Padding.', unless: (v) => v === 8, carries: (v) => v === 4 } };
  expect([8, 4, 6].map((pad) => lossesOf(table, { pad }).length)).toEqual([0, 0, 1]);
  const said: string[] = [];
  const report = lossReporter(table, (m) => said.push(m));
  for (const pad of [8, 4]) report({ pad });
  expect(said).toEqual([]);
  report({ pad: 6 });
  expect(said).toEqual(['Padding.']);
});

describe('a Coverage', () => {
  it('typechecks only with a rule for every field and for no other', () => {
    // @ts-expect-error — `tags` has no rule.
    const missing: Coverage<Box> = { id: 'kept', pad: 'kept' };
    // @ts-expect-error — `Box` has no `gone`.
    const extra: Coverage<Box> = { id: 'kept', pad: 'kept', tags: 'kept', gone: 'kept' };
    const shared = { pad: { lost: 'x' } } satisfies SharedLosses<Box>;
    // @ts-expect-error — the shared losses leave `tags` out, so the table must not.
    const spread: Coverage<Box> = { ...shared, id: 'kept' };
    // @ts-expect-error — what formats share cannot claim a field is kept.
    const kept: SharedLosses<Box> = { pad: 'kept' };
    type Row = { kind: 'text'; text: string } | { kind: 'rule' };
    // @ts-expect-error — kind `rule` has no table.
    const kinds: CoverageByKind<Row> = { text: { text: 'kept' } };
    expect([missing, extra, spread, kept, kinds]).toHaveLength(5);
  });

  it('asks a rule for every field of every member of a union, read member by member', () => {
    type Shape = { kind: 'dot'; radius: number } | { kind: 'line'; length: number };
    // @ts-expect-error — a line's `length` has no rule.
    const plain: Coverage<Shape> = { kind: 'kept', radius: 'kept' };
    const whole: Coverage<Shape> = { kind: 'kept', radius: 'kept', length: { lost: (v) => `A length of ${v.toFixed(1)} was dropped.` } };
    expect(lossesOf<Shape>(whole, { kind: 'line', length: 2 })).toEqual([{ field: 'length', lost: 'A length of 2.0 was dropped.' }]);

    type Mark = { kind: 'line' | 'curve'; points: number[] } | { kind: 'text'; text: string };
    // @ts-expect-error — `line` and `curve` are one member's kinds, and each needs its `points` rule.
    const grouped: CoverageByKind<Mark> = { line: {}, curve: {}, text: { text: 'kept' } };
    const groupedWhole: CoverageByKind<Mark> = { line: { points: 'kept' }, curve: { points: 'kept' }, text: { text: 'kept' } };

    type Step = { kind: 'go'; to: string } | { kind: 'go'; by: number } | { kind: 'stop' };
    // @ts-expect-error — the second `go` member's `by` has no rule.
    const shared: CoverageByKind<Step> = { go: { to: 'kept' }, stop: {} };
    const sharedWhole: CoverageByKind<Step> = { go: { to: 'kept', by: 'kept' }, stop: {} };

    const samples: Samples<Shape> = { kind: { changes: ['line'] }, radius: { changes: [2] }, length: { changes: [3] } };
    // @ts-expect-error — samples ask for every member's fields as the table does.
    const fewer: Samples<Shape> = { kind: { changes: ['line'] }, radius: { changes: [2] } };
    expect([plain, grouped, groupedWhole, shared, sharedWhole, samples, fewer]).toHaveLength(7);
  });
});

it('typechecks a field or key rule as inert or lost, never both', () => {
  // @ts-expect-error — a field that carries nothing has nothing to lose.
  const field: Coverage<{ pad: number }> = { pad: { inert: 'never drawn', lost: 'Padding.' } };
  // @ts-expect-error — nor has a key.
  const key: KeyRule = { inert: 'never drawn', lost: 'Padding.' };
  expect([field, key]).toHaveLength(2);
});

describe('bagOf', () => {
  const KEYS = vocabulary({
    color: 'read', html: { inert: 'editor state' }, shadow: { lost: 'Shadows were dropped.', unless: (v) => v === '0' },
  }, { unset: (v) => v === '' });
  const read = (pairs: Record<string, string>) => {
    const warnings = new Warnings();
    return { bag: bagOf(KEYS, Object.entries(pairs), (v) => v, warnings, 'Not held'), warnings: () => warnings.all() };
  };

  it('reads its declared keys and reports the lost ones and the ones it does not know', () => {
    const { bag, warnings } = read({ color: 'red', html: '1', shadow: '1', glow: 'x', constructor: 'y' });
    expect(bag.get('color')).toBe('red');
    expect(warnings()).toEqual(['Shadows were dropped.', 'Not held: glow, constructor.']);
  });

  it('says nothing of a key it skips, unless its rules name it', () => {
    const warnings = new Warnings();
    const keys = vocabulary({ 'x-glow': { lost: 'Glows were dropped.' } }, { skip: (key) => key.startsWith('x-') });
    bagOf(keys, [['x-glow', '1'], ['x-other', '1'], ['other', '1']], (v) => v, warnings, 'Not held');
    expect(warnings.all()).toEqual(['Glows were dropped.', 'Not held: other.']);
  });

  it('says nothing of a value that sets nothing', () => {
    expect(read({ shadow: '0' }).warnings()).toEqual([]);
    expect(read({ shadow: '', glow: '' }).warnings()).toEqual([]);
  });

  it('typechecks only for a key declared read', () => {
    const { bag } = read({});
    // @ts-expect-error — no such key is declared.
    bag.get('glow');
    // @ts-expect-error — declared, and not as read.
    expect(bag.has('shadow')).toBe(false);
    const numbered = bagOf(vocabulary({ 1: 'read' }), [['1', 'one']], (v) => v, new Warnings(), 'Not held');
    expect(numbered.get('1')).toBe('one');
    expect([readsKey(KEYS, 'color'), readsKey(KEYS, 'shadow'), readsKey(KEYS, 'toString')]).toEqual([true, false, false]);
  });
});

it('reports a constant sentence once even when the callback submits another item', () => {
  const table: Coverage<{ pad: number }> = { pad: { lost: 'Padding.' } };
  const messages: string[] = [];
  const report = lossReporter(table, (message) => {
    messages.push(message);
    if (messages.length === 1) report({ pad: 2 });
  });
  report({ pad: 1 });
  expect(messages).toEqual(['Padding.']);
});

it('counts only own fields as writer losses', () => {
  interface Item { label: string; metadata?: string }
  const table: Coverage<Item> = { label: 'kept', metadata: { lost: 'Metadata.' } };
  const item: Item = { label: 'a' };
  Object.setPrototypeOf(item, { metadata: 'inherited' });
  expect(lossesOf(table, item)).toEqual([]);
  const messages: string[] = [];
  lossReporter(table, (message) => messages.push(message))(item);
  expect(messages).toEqual([]);
});

it('reports declared symbol fields', () => {
  const metadata = Symbol('metadata');
  const table: Coverage<{ [metadata]: number }> = { [metadata]: { lost: 'Metadata.' } };
  expect(lossesOf(table, { [metadata]: 1 })).toEqual([{ field: metadata, lost: 'Metadata.' }]);
});

it('converts a present undefined neighbor to vocabulary text', () => {
  const keys = vocabulary({ flag: 'read', note: { lost: 'Note.', unless: (_, get) => get('flag') === '' } });
  const warnings = new Warnings();
  bagOf(keys, [['flag', undefined], ['note', 'set']], (value) => value ?? '', warnings, 'Unknown');
  expect(warnings.all()).toEqual([]);
});
