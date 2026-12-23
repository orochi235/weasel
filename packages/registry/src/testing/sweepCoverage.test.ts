import { describe, expect, it } from 'vitest';
import { bagOf, vocabulary, type Coverage } from '../coverage';
import { Warnings } from '../warnings';
import { sweepCoverage, sweepVocabulary, type Samples, type Swept } from './sweepCoverage';

interface Item { name: string; color?: string; pad?: number; note?: string }

const TABLE: Coverage<Item> = {
  name: 'kept', color: 'kept', pad: { lost: 'Padding was dropped.', unless: (v) => v === 8 }, note: { inert: 'nobody draws it' },
};
const SAMPLES: Samples<Item> = { name: { changes: ['b'] }, color: { changes: ['red', 'blue'] }, pad: { changes: [4], same: [8] }, note: { changes: ['x'] } };
const good = (i: Item): Swept => ({ out: `${i.name} ${i.color ?? ''}`, warnings: i.pad !== undefined && i.pad !== 8 ? ['Padding was dropped.'] : [] });
const sweep = (write: (item: Item) => Swept, table = TABLE, samples = SAMPLES) => sweepCoverage({ base: { name: 'a' }, table, samples, write });

describe('sweepCoverage', () => {
  it('finds no fault in a writer that does what its table says', () => {
    expect(sweep(good)).toEqual([]);
  });

  it('catches a kept field the writer ignores, and one value of it alone', () => {
    expect(sweep((i) => good({ name: i.name, ...(i.pad !== undefined ? { pad: i.pad } : {}) }))).toEqual([
      'color = "red" is lost without a word.', 'color = "blue" is lost without a word.', 'color is declared kept, and no value changed the output.',
    ]);
    expect(sweep((i) => (i.color === 'blue' ? good({ name: i.name }) : good(i)))).toEqual(['color = "blue" is lost without a word.']);
  });

  it('catches a kept field that only ever warns', () => {
    const write = (i: Item): Swept => ({ ...good({ ...i, color: '' }), warnings: i.color !== undefined ? ['No colors.'] : good(i).warnings });
    expect(sweep(write)).toEqual(['color is declared kept, and no value changed the output.']);
  });

  it('catches a forgotten lost rule, a warning at a default, and a sentence no value tries', () => {
    expect(sweep((i) => ({ ...good(i), warnings: [] }))).toEqual(['pad = 4 is declared lost, and nothing said so.']);
    expect(sweep((i) => ({ ...good(i), warnings: i.pad !== undefined ? ['Padding was dropped.'] : [] })))
      .toEqual(['pad = 8 means unset, and changed the warnings.']);
    expect(sweep(good, TABLE, { ...SAMPLES, pad: { changes: [8] } })).toEqual(['pad is declared lost, and every value tried is excused.']);
  });

  it('catches an inert field that changes the output', () => {
    expect(sweep((i) => ({ ...good(i), out: `${i.name} ${i.color ?? ''} ${i.note ?? ''}`.trimEnd().padEnd(3) })))
      .toContain('note = "x" is declared inert, and changed the output.');
  });
});

describe('sweepVocabulary', () => {
  const KEYS = vocabulary({ color: 'read', html: { inert: 'editor state' } });
  const samples = { color: { changes: ['red'] }, html: { changes: ['1'] } };
  const read = (reported: boolean, colored: boolean) => (p: Readonly<Record<string, string>>): Swept => ({
    out: colored ? p.color : undefined, warnings: reported ? Object.keys(p).filter((k) => k !== 'color' && k !== 'html') : [],
  });

  it('catches a read key the reader ignores and a key nobody reports', () => {
    expect(sweepVocabulary({ vocabulary: KEYS, samples, read: read(true, true) })).toEqual([]);
    expect(sweepVocabulary({ vocabulary: KEYS, samples, read: read(false, false) })).toEqual([
      'color = "red" is lost without a word.',
      'A key the vocabulary does not name is dropped without a word.',
    ]);
  });
});

it('probes a declared symbol field', () => {
  const metadata = Symbol('metadata');
  expect(sweepCoverage({
    base: {} as { [metadata]?: string },
    table: { [metadata]: 'kept' },
    samples: { [metadata]: { changes: ['tag'] } },
    write: () => ({ out: null, warnings: [] }),
  })).toContain('Symbol(metadata) is declared kept, and no value changed the output.');
});

it('sweeps own vocabulary keys and respects filtering when choosing an unknown key', () => {
  const keys = vocabulary({
    sweep_stray_key: { inert: 'fixture metadata' },
    note: { lost: 'Note.', unless: (_, get) => get('constructor') !== undefined },
  }, { skip: (key) => key.startsWith('sweep_') });
  expect(sweepVocabulary({
    vocabulary: keys,
    samples: { sweep_stray_key: { changes: ['x'] }, note: { changes: ['x'] } },
    read: (pairs) => {
      const warnings = new Warnings();
      bagOf(keys, Object.entries(pairs), (value) => value, warnings, 'Unknown');
      return { out: null, warnings: warnings.all() };
    },
  })).toEqual([]);
});
