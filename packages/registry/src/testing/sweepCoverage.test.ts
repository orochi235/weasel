import { describe, expect, it } from 'vitest';
import { bagOf, vocabulary, type Coverage } from '../formats/coverage';
import { Warnings } from '../signals/warnings';
import { sweepCoverage, sweepCoverageAsync, sweepVocabulary, type Samples, type Swept } from './sweepCoverage';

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

  it('catches a lost field that is written, unless the writer says it wrote another way', () => {
    const written = (i: Item): Swept => ({ ...good(i), out: `${good(i).out as string} ${i.pad === 4 ? 4 : ''}`.trimEnd() });
    expect(sweep(written)).toEqual(['pad = 4 is declared lost, and changed the output.']);
    expect(sweep((i) => (i.pad === 4 ? { ...written(i), fallback: true } : written(i)))).toEqual([]);
  });

  it('catches a warning the item gives without the field, so a writer dropping it in silence would pass', () => {
    const given = { ...SAMPLES, pad: { changes: [4], given: { color: 'red' } } } satisfies Samples<Item>;
    const write = (i: Item): Swept => ({ ...good(i), warnings: i.color === 'red' ? ['Padding was dropped.'] : [] });
    expect(sweep(write, TABLE, given)).toEqual(['pad = 4 cannot be checked: the item it is set on already gives its warning.']);
  });

  it('catches a warned field no value of which warns', () => {
    const table: Coverage<Item> = { ...TABLE, color: 'warned' };
    expect(sweep(good, table)).toEqual(['color is declared warned, and no value warned.']);
    expect(sweep((i) => ({ ...good(i), warnings: i.color === 'blue' ? ['No blue.'] : good(i).warnings }), table)).toEqual([]);
  });

  it('holds a writer that takes its time to the same rules', async () => {
    const written = (i: Item): Swept => ({ ...good(i), out: [i.name, i.color, i.pad] });
    const later = (write: (item: Item) => Swept) =>
      sweepCoverageAsync({ base: { name: 'a' }, table: TABLE, samples: { ...SAMPLES, pad: { changes: [4] } }, write: async (i) => write(i) });
    expect(await later(written)).toEqual(['pad = 4 is declared lost, and changed the output.']);
    expect(await later((i) => ({ ...written(i), ...(i.pad === 4 ? { fallback: true } : {}) }))).toEqual([]);
    expect(await later((i) => ({ ...good(i), warnings: ['Padding was dropped.'] })))
      .toEqual(['pad = 4 cannot be checked: the item it is set on already gives its warning.']);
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

it('counts only a warning the field adds, not a baseline warning it takes away', () => {
  interface Paint { name: string; color?: string }
  const write = (i: Paint): Swept => ({ out: i.name, warnings: i.color === undefined ? ['No color: drawn black.'] : [] });
  const samples: Samples<Paint> = { name: { changes: ['b'] }, color: { changes: ['red'] } };
  expect(sweepCoverage<Paint>({ base: { name: 'a' }, table: { name: 'kept', color: 'warned' }, samples, write }))
    .toEqual(['color = "red" is lost without a word.', 'color is declared warned, and no value warned.']);
  expect(sweepVocabulary({
    vocabulary: vocabulary({ color: 'read' }, { skip: () => true }), samples: { color: { changes: ['red'] } }, read: (p) => write({ name: 'a', ...p }),
  })[0]).toBe('color = "red" is lost without a word.');
});

describe('sweepVocabulary, a key the base already sets', () => {
  const keys = vocabulary({ stroke: 'read' }, { skip: (key) => key !== 'app' });
  const sweep = (read: (stroke: string | undefined) => Swept, changes = ['red']) => sweepVocabulary({
    vocabulary: keys, samples: { stroke: { changes } }, base: { stroke: '#000' }, stray: { key: 'app', value: 'x' },
    read: (p) => { const s = read(p.stroke); return { ...s, warnings: [...s.warnings, ...(p.app !== undefined ? ['app'] : [])] }; },
  });

  it('catches a value read as the key left out, though it differs from the base', () => {
    expect(sweep((s) => ({ out: s === '#000' ? 'black' : 'default', warnings: [] }))).toEqual(['stroke = "red" is lost without a word.']);
    expect(sweep((s) => ({ out: s ?? 'default', warnings: [] }))).toEqual([]);
  });

  it('catches a value read as the base has it, and takes a warning of its own', () => {
    expect(sweep((s) => ({ out: s === undefined ? 'default' : 'black', warnings: [] }))).toEqual(['stroke = "red" is lost without a word.']);
    expect(sweep((s) => ({ out: s === '#000' ? 'black' : 'default', warnings: s === 'red' ? ['No red.'] : [] }))).toEqual([]);
  });

  it('takes a file that cannot be read without the key as different', () => {
    expect(sweep((s) => {
      if (s === undefined) throw new Error('no stroke');
      return { out: s, warnings: [] };
    })).toEqual([]);
  });
});

describe('a lost rule that says nothing of a value', () => {
  const samples = { ...SAMPLES, pad: { changes: [4, 8] } } satisfies Samples<Item>;
  const pad = (shown: number | undefined, i: Item): Swept => ({ ...good(i), out: `${good(i).out as string}${i.pad === shown ? ` ${i.pad}` : ''}` });

  it('holds one `unless` excuses to the output of leaving it unset', () => {
    expect(sweep((i) => pad(8, i), TABLE, samples)).toEqual(['pad = 8 is excused, and changed the output.']);
    expect(sweep((i) => ({ ...pad(8, i), ...(i.pad === 8 ? { fallback: true } : {}) }), TABLE, samples)).toEqual([]);
    expect(sweep(good, TABLE, samples)).toEqual([]);
  });

  it('holds one the codec `carries` to changing the output, with no warning', () => {
    const table: Coverage<Item> = { ...TABLE, pad: { lost: 'Padding was dropped.', carries: (v) => v === 8 } };
    expect(sweep((i) => pad(8, i), table, samples)).toEqual([]);
    expect(sweep(good, table, samples)).toEqual(['pad = 8 is declared carried, and left the output as it was.']);
    expect(sweep((i) => ({ ...pad(8, i), warnings: i.pad !== undefined ? ['Padding was dropped.'] : [] }), table, samples))
      .toEqual(['pad = 8 is declared carried, and warned.']);
  });

  it('holds a key to the same', () => {
    const keys = vocabulary({ space: { lost: 'Blending.', unless: (v) => v === 'srgb', carries: (v) => v === 'linear' } });
    const faults = (drawn: readonly string[]) => sweepVocabulary({
      vocabulary: keys, samples: { space: { changes: ['oklab', 'linear', 'srgb'] } },
      read: (p) => {
        const warnings = new Warnings();
        bagOf(keys, Object.entries(p), (v) => v, warnings, 'Unknown');
        return { out: drawn.includes(p.space!) ? p.space : null, warnings: warnings.all() };
      },
    });
    expect(faults(['linear'])).toEqual([]);
    expect(faults(['srgb'])).toEqual(['space = "linear" is declared carried, and left the output as it was.', 'space = "srgb" is excused, and changed the output.']);
  });
});

it('leaves no write unhandled when a later write throws before it is awaited', async () => {
  const unhandled: unknown[] = [];
  const hear = (reason: unknown) => { unhandled.push(reason); };
  process.on('unhandledRejection', hear);
  try {
    let n = 0;
    const write = (): Promise<Swept> => {
      if (n++ === 0) return Promise.reject(new Error('baseline'));
      throw new Error('second');
    };
    await expect(sweepCoverageAsync({ base: { name: 'a' }, table: TABLE, samples: SAMPLES, write })).rejects.toThrow('second');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).toEqual([]);
  } finally {
    process.off('unhandledRejection', hear);
  }
});

it('asks a stray key for a warning of its own, not one the base already gives', () => {
  const keys = vocabulary({ label: { inert: 'shown elsewhere' } });
  const read = (): Swept => ({ out: null, warnings: ['Label "sweep_stray_key" is long.'] });
  expect(sweepVocabulary({ vocabulary: keys, samples: { label: { changes: ['x'] } }, base: { label: 'sweep_stray_key' }, read }))
    .toEqual(['A key the vocabulary does not name is dropped without a word.']);
});

describe('sweepVocabulary, a vocabulary that skips every name the sweep makes up', () => {
  const keys = vocabulary({ color: 'read' }, { skip: (key) => !key.startsWith('app:') });
  const samples = { color: { changes: ['red'] } };
  const read = (reports: boolean) => (pairs: Readonly<Record<string, string>>): Swept => {
    const warnings = new Warnings();
    const bag = bagOf(keys, Object.entries(pairs), (value) => value, reports ? warnings : new Warnings(), 'Unknown');
    return { out: bag.get('color'), warnings: warnings.all() };
  };

  it('faults the unknown-key check it could not run, and asks for a stray key', () => {
    expect(sweepVocabulary({ vocabulary: keys, samples, read: read(true) })).toEqual([
      'The check for a key the vocabulary does not name could not run: every name it tried is skipped or unset. Pass `stray`.',
    ]);
  });

  it('tries the stray key given, and catches a reader that drops it', () => {
    const stray = { key: 'app:zoom', value: '2' };
    expect(sweepVocabulary({ vocabulary: keys, samples, read: read(true), stray })).toEqual([]);
    expect(sweepVocabulary({ vocabulary: keys, samples, read: read(false), stray })).toEqual(['A key the vocabulary does not name is dropped without a word.']);
  });

  it('faults a stray key the vocabulary declares, the base sets, or it would not report', () => {
    const sweep = (stray: { key: string; value: string }, base?: Readonly<Record<string, string>>) =>
      sweepVocabulary({ vocabulary: keys, samples, read: read(true), stray, ...(base ? { base } : {}) });
    expect(sweep({ key: 'color', value: 'x' })).toEqual(['The stray key color is one the vocabulary declares.']);
    expect(sweep({ key: 'app:zoom', value: '2' }, { 'app:zoom': '1' })[0]).toBe('The stray key app:zoom is one the base or a sample\'s given sets.');
    expect(sweep({ key: 'other', value: 'x' })).toEqual(['The stray key other = "x" is one the vocabulary does not report.']);
  });
});

it('sweeps bigint and cyclic samples', () => {
  const cyclic: { self?: unknown } = {};
  cyclic.self = cyclic;
  expect(sweepCoverage({
    base: {} as { value?: unknown }, table: { value: 'kept' }, samples: { value: { changes: [2n, cyclic] } },
    write: ({ value }) => ({ out: value === cyclic ? 'cyclic' : String(value), warnings: [] }),
  })).toEqual([]);
  expect(sweepCoverage({
    base: {} as { value?: bigint }, table: { value: 'kept' }, samples: { value: { changes: [2n] } },
    write: () => ({ out: null, warnings: [] }),
  })[0]).toBe('value = 2n is lost without a word.');
});

it('compares unset-equivalent samples with the file without the key', () => {
  const sweep = (same: string) => sweepVocabulary({
    vocabulary: vocabulary({ stroke: 'read' }),
    samples: { stroke: { changes: ['red'], same: [same] } },
    base: { stroke: 'black' },
    read: ({ stroke, ...rest }) => ({
      out: stroke || 'default',
      warnings: Object.keys(rest).map((key) => `Unknown: ${key}.`),
    }),
  });
  expect(sweep('')).toEqual([]);
  expect(sweep('black')).toEqual(['stroke = "black" means unset, and changed the output.']);
});

it('requires an unknown-key warning to name the whole key', () => {
  const sweep = (warning: string) => sweepVocabulary({
    vocabulary: vocabulary({ color: 'read' }),
    samples: { color: { changes: ['red'] } },
    stray: { key: 'other', value: '1' },
    read: ({ color, other }) => ({ out: color, warnings: other ? [warning] : [] }),
  });
  for (const warning of ['Ignored another.', 'Unknown: app:other.', 'Unknown: other-key.']) {
    expect(sweep(warning)).toEqual(['A key the vocabulary does not name is dropped without a word.']);
  }
  expect(sweep('Unknown: other.')).toEqual([]);
});
