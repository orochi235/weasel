import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { PREF_ELSE, pref } from '@weasel-js/prefs-schema';
import { prefsCss, prefsCssAttributes } from './css';
import { createDefaultsSource } from './defaultsSource';
import { createPrefsStore } from './store';

const MODE = 'look.mode';
const DENSITY = 'look.density';

const SCHEMA = pref.group('Prefs', {
  look: pref.group('Look', {
    mode: pref.enum('Mode', 'dark', ['dark', 'light']),
    density: pref.enum('Density', 'compact', ['compact', 'roomy']),
  }),
  gap: pref.number('Gap', 4, { unit: { scale: 1, suffix: 'px' }, scopes: [{ selector: MODE }, { selector: DENSITY }] }),
  surface: pref.color('Surface', '#000000', { scopes: [{ selector: MODE }] }),
  gridGap: pref.number('Grid gap', 2),
  turn: pref.number('Turn', Math.PI, { unit: { scale: Math.PI / 180, suffix: '°' } }),
  shown: pref.boolean('Shown', true),
  face: pref.string('Face', "O'Neil Sans"),
  tags: { kind: 'list', name: 'Tags', description: '', default: [], item: pref.string('Tag', '') },
});

const byMode = (dark: unknown, light: unknown) => ({ $by: MODE, $in: { dark, light } });
const byDensity = (compact: unknown, roomy: unknown) => ({ $by: DENSITY, $in: { compact, roomy } });

const make = (initial: [string, unknown][] = []) =>
  createPrefsStore(SCHEMA, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial }));

const blocksOf = (css: string): Record<string, string[]> =>
  Object.fromEntries(css.split('\n\n').map((block) => {
    const [head, ...lines] = block.split('\n');
    return [head!.replace(' {', ''), lines.slice(0, -1).map((line) => line.trim())];
  }));

describe('prefsCss', () => {
  it('escapes a line break in a string, which a CSS string cannot hold raw', () => {
    const store = make([['face', 'Two\nlines\r\nhere']]);
    expect(blocksOf(prefsCss(store))[':where(:root)']).toContain(String.raw`--face: 'Two\a lines\a here';`);
  });

  it('leaves out a quantity whose units cannot be read', () => {
    const schema = pref.group('Prefs', { gap: pref.number('Gap', 4), margin: pref.quantity('Margin', { value: 1, unit: 'cm' }, { base: 'mm', units: { mm: 1, cm: 0 } }) });
    const css = prefsCss(createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' })));
    expect(blocksOf(css)[':where(:root)']).toEqual(['--gap: 4;']);
  });

  it('writes a held color whose text would end its declaration or its block as its default', () => {
    const css = prefsCss(make([['surface', 'red; } :root { --hijack: 1']]));
    expect(css).not.toContain('hijack');
    expect(blocksOf(css)[':where(:root)']).toContain('--surface: #000000;');
  });

  it('leaves out a color whose brackets do not balance, which would swallow the rest of the sheet', () => {
    const schema = pref.group('Prefs', { surface: pref.color('Surface', '#000000'), gap: pref.number('Gap', 4) });
    const source = { schema, values: () => ({ surface: 'rgb(255, 0, 0', gap: 4 }), scope: () => undefined, get: () => undefined };
    const root = blocksOf(prefsCss(source))[':where(:root)'];
    expect(root).toEqual(['--gap: 4;']);
    const closed = { ...source, values: () => ({ surface: 'color-mix(in oklab, rgb(1 2 3), red)', gap: 4 }) };
    expect(blocksOf(prefsCss(closed))[':where(:root)']).toContain('--surface: color-mix(in oklab, rgb(1 2 3), red);');
  });

  it('sets every leaf with a CSS form on the root, by kind, and leaves out a kind with none', () => {
    const blocks = blocksOf(prefsCss(make()));
    expect(blocks[':where(:root)']).toEqual([
      '--look-mode: dark;',
      '--look-density: compact;',
      '--gap: 4px;',
      '--surface: #000000;',
      '--grid-gap: 2;',
      '--turn: 180deg;',
      '--shown: 1;',
      "--face: 'O\\'Neil Sans';",
    ]);
  });

  it('writes a selector under each of its own options, and nothing else when no value is split', () => {
    expect(Object.keys(blocksOf(prefsCss(make())))).toEqual([
      ':where(:root)',
      ":where(:root[data-look-mode='dark'])",
      ":where(:root[data-look-mode='light'])",
      ":where(:root[data-look-density='compact'])",
      ":where(:root[data-look-density='roomy'])",
    ]);
    expect(blocksOf(prefsCss(make()))[":where(:root[data-look-mode='light'])"]).toEqual(['--look-mode: light;']);
  });

  it('writes a split value in a block per option, and on the root at the member the defaults name', () => {
    const store = make([['surface', byMode('#111111', '#eeeeee')], [MODE, 'light']]);
    const blocks = blocksOf(prefsCss(store));
    expect(blocks[':where(:root)']).toContain('--surface: #111111;');
    expect(blocks[":where(:root[data-look-mode='dark'])"]).toEqual(['--look-mode: dark;', '--surface: #111111;']);
    expect(blocks[":where(:root[data-look-mode='light'])"]).toEqual(['--look-mode: light;', '--surface: #eeeeee;']);
  });

  it('writes only the choices a value tells apart, the blocks naming more selectors last', () => {
    const blocks = blocksOf(prefsCss(make([['gap', byMode(byDensity(4, 8), 6)]])));
    expect(Object.keys(blocks)).toEqual([
      ':where(:root)',
      ":where(:root[data-look-mode='dark'])",
      ":where(:root[data-look-mode='light'])",
      ":where(:root[data-look-density='compact'])",
      ":where(:root[data-look-density='roomy'])",
      ":where(:root[data-look-mode='dark'][data-look-density='compact'])",
      ":where(:root[data-look-mode='dark'][data-look-density='roomy'])",
    ]);
    expect(blocks[":where(:root[data-look-mode='light'])"]).toContain('--gap: 6px;');
    expect(blocks[":where(:root[data-look-mode='dark'])"]).toEqual(['--look-mode: dark;']);
    expect(blocks[":where(:root[data-look-mode='dark'][data-look-density='roomy'])"]).toEqual(['--gap: 8px;']);
  });

  it('quotes an enum option that is a CSS-wide keyword, and writes any other ident bare', () => {
    const at = (value: 'inherit' | 'Initial' | 'left') => {
      const schema = pref.group('Prefs', { align: pref.enum('Align', value, ['inherit', 'Initial', 'left']) });
      return prefsCss(createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' })));
    };
    expect(at('inherit')).toContain("--align: 'inherit';");
    expect(at('Initial')).toContain("--align: 'Initial';");
    expect(at('left')).toContain('--align: left;');
  });

  it('keeps a block for two selectors apart from one option whose name reads like both', () => {
    const odd = 'dark&look.density=compact';
    const schema = pref.group('Prefs', {
      look: pref.group('Look', {
        mode: pref.enum('Mode', 'dark', ['dark', odd]),
        density: pref.enum('Density', 'compact', ['compact', 'roomy']),
      }),
      gap: pref.number('Gap', 4, { unit: { scale: 1, suffix: 'px' }, scopes: [{ selector: MODE }, { selector: DENSITY }] }),
    });
    const initial: [string, unknown][] = [['gap', { $by: MODE, $in: { dark: byDensity(9, 8), [odd]: 6 } }]];
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial }));
    const blocks = blocksOf(prefsCss(store));
    expect(blocks[":where(:root[data-look-mode='dark'][data-look-density='compact'])"]).toEqual(['--gap: 9px;']);
    expect(blocks[`:where(:root[data-look-mode='${odd}'])`]).toEqual([`--look-mode: '${odd}';`, '--gap: 6px;']);
  });

  it('puts a block naming more selectors after every block naming fewer, wherever its leaf sits in the schema', () => {
    const schema = pref.group('Prefs', {
      gap: pref.number('Gap', 4, { scopes: [{ selector: 'mode' }, { selector: 'density' }] }),
      mode: pref.enum('Mode', 'dark', ['dark', 'light']),
      density: pref.enum('Density', 'compact', ['compact', 'roomy']),
    });
    const initial: [string, unknown][] = [['gap', { $by: 'mode', $in: { dark: { $by: 'density', $in: { compact: 1, roomy: 2 } }, light: 3 } }]];
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial }));
    const named = Object.keys(blocksOf(prefsCss(store))).map((head) => head.split('[').length - 1);
    expect(named).toEqual([...named].sort((a, b) => a - b));
    expect(named.at(-1)).toBe(2);
  });

  it('reads an option a scope holds nothing for as the default', () => {
    const blocks = blocksOf(prefsCss(make([['surface', { $by: MODE, $in: { dark: '#111111' } }]])));
    expect(blocks[":where(:root[data-look-mode='light'])"]).toContain('--surface: #000000;');
  });

  it('takes its root, its property and attribute names, and a value from the caller', () => {
    const css = prefsCss(make([['surface', byMode('#111111', '#eeeeee')]]), {
      root: '.app',
      property: (path) => (path.startsWith('look.') || path === 'gap' ? null : `--x-${path}`),
      attribute: (selector) => `data-${selector.split('.').pop()}`,
      value: (value, leaf) => (leaf.kind === 'list' ? String((value as unknown[]).length) : leaf.kind === 'boolean' ? null : undefined),
    });
    const blocks = blocksOf(css);
    expect(blocks[':where(.app)']).toEqual(['--x-surface: #111111;', '--x-gridGap: 2;', '--x-turn: 180deg;', "--x-face: 'O\\'Neil Sans';", '--x-tags: 0;']);
    expect(blocks[":where(.app[data-mode='light'])"]).toEqual(['--x-surface: #eeeeee;']);
  });
});

describe('prefsCss at a shadow root', () => {
  it('matches the attributes inside `:host()`', () => {
    const heads = Object.keys(blocksOf(prefsCss(make(), { root: ':host' })));
    expect(heads.slice(0, 2)).toEqual([':where(:host)', ":where(:host([data-look-mode='dark']))"]);
  });
});

describe('prefsCssAttributes', () => {
  it('names each selector with the option the store has it at', () => {
    const store = make([[MODE, 'light']]);
    expect(prefsCssAttributes(store)).toEqual({ 'data-look-mode': 'light', 'data-look-density': 'compact' });
    expect(prefsCssAttributes(store, { attribute: (selector) => `data-${selector.split('.').pop()}` })).toEqual({ 'data-mode': 'light', 'data-density': 'compact' });
  });
});

describe('prefsCss root block', () => {
  it('writes a selector that starts auto at its auto value, as a store at defaults reads it', () => {
    const schema = pref.group('Prefs', {
      mode: { ...pref.enum('Mode', 'light', ['light', 'dark']), auto: { on: true, value: 'dark' } },
      accent: pref.color('Accent', '#ffffff', { scopes: [{ selector: 'mode' }] }),
    });
    const store = createPrefsStore(schema, createRecordCache({
      storage: createMemoryAdapter(), prefix: 'p.', initial: [['accent', { $by: 'mode', $in: { light: '#ffffff', dark: '#000000' } }]],
    }));
    expect(store.get('mode')).toBe('dark');
    const root = blocksOf(prefsCss(store))[':where(:root)'];
    expect(root).toContain('--mode: dark;');
    expect(root).toContain('--accent: #000000;');
  });
});

describe('two paths the default names spell alike', () => {
  it('writes the first leaf under the name and leaves out the other, warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const schema = pref.group('Prefs', {
      look: pref.group('Look', { gridGap: pref.number('Gap', 2), grid: pref.group('Grid', { gap: pref.number('Gap', 9) }) }),
    });
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
    expect(blocksOf(prefsCss(store))[':where(:root)']).toEqual(['--look-grid-gap: 2;']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"look.grid.gap" and "look.gridGap" are both written as --look-grid-gap'));
    warn.mockRestore();
  });

  it('sets the first selector\'s attribute and leaves out the other, warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const schema = pref.group('Prefs', {
      a: pref.group('A', { bC: pref.enum('One', 'x', ['x', 'y']), b: pref.group('B', { c: pref.enum('Two', 'p', ['p', 'q']) }) }),
      tint: pref.color('Tint', '#000000', { scopes: [{ selector: 'a.bC' }, { selector: 'a.b.c' }] }),
    });
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
    expect(prefsCssAttributes(store)).toEqual({ 'data-a-b-c': 'x' });
    expect(prefsCss(store)).not.toContain("'q'");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"a.b.c" and "a.bC" are both written as data-a-b-c'));
    warn.mockRestore();
  });
});

describe('prefsCss and a closed scope', () => {
  it('writes the value it proposes for an option repaired, as the store reads it', () => {
    const schema = pref.group('Prefs', {
      mode: pref.enum('Mode', 'light', ['dark', 'light']),
      gap: pref.number('Gap', 4, { max: 10, scopes: [{ selector: 'mode', overrides: { dark: 20, light: 3 } }] }),
    });
    const initial: [string, unknown][] = [['gap', { $by: 'mode', $in: { light: 5 } }]];
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial }));
    expect(blocksOf(prefsCss(store))[":where(:root[data-mode='dark'])"]).toContain('--gap: 10;');
  });
});

it('uses legacy selector options and the store’s repaired proposals in scoped rules', async () => {
  const schema = pref.group('Prefs', {
    mode: pref.enum('Mode', 'dark', ['dark', 'light']),
    legacy: pref.enum('Legacy', 'a', ['a', 'b']),
    gap: pref.number('Gap', 4, { scopes: [{ selector: 'mode', overrides: { dark: 4, light: 20 } }] }),
  });
  const initial: [string, unknown][] = [['gap', { $by: 'mode', $in: {
    dark: { $by: 'legacy', $in: { a: 5, b: 6 } },
  } }]];
  const cache = createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.', initial });
  const store = createPrefsStore(schema, cache, { number: (value) => Math.min(Number(value), 10) });
  try {
    const blocks = blocksOf(prefsCss(store));
    expect(blocks[":where(:root[data-mode='light'])"]).toContain('--gap: 10;');
    expect(blocks[":where(:root[data-mode='dark'][data-legacy='b'])"]).toContain('--gap: 6;');
    expect(prefsCssAttributes(store)).toEqual({ 'data-mode': 'dark', 'data-legacy': 'a' });
    expect(createDefaultsSource(schema).values({ at: { legacy: 'b' } }).legacy).toBe('b');
  } finally {
    await store.close();
  }
});

it('qualifies each root in a selector list and clears the shared custom property under an empty option', async () => {
  const store = make([['surface', { $by: MODE, $in: { light: '#eeeeee' }, [PREF_ELSE]: '#111111' }]]);
  try {
    const sheet = prefsCss(store, {
      root: '.app, .preview',
      value: (value, _leaf, path) => path === 'surface' && value === '#eeeeee' ? null : undefined,
    });
    expect(blocksOf(sheet)[":where(:is(.app, .preview)[data-look-mode='light'])"]).toContain('--surface: initial;');
  } finally {
    await store.close();
  }
});
