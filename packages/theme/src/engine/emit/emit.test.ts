import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { axisChoiceKey } from '../../model/axes';
import type { ThemeDefinition } from '../../model/definition';
import { TOKEN_HOOKS } from '../../hooks';
import { bake } from '../bake';
import { axisDependencies } from '../derivation/deps';
import { derive } from '../derivation/derive';
import { substitute } from './cascade.fixture';
import { cssValue, emitCss } from './css';
import { emitManifest } from './manifest';
import { emitThemes } from './themes';

const E: ThemeDefinition = {
  name: 'e',
  axes: {
    mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } },
    density: { default: 'comfortable', values: { comfortable: {}, compact: {} } },
  },
  semantics: {
    surface: { by: 'mode', dark: { ref: 'ink', type: 'color', description: 'The page.' }, light: { ref: 'paper', type: 'color' } },
    gap: { by: 'density', comfortable: { value: '4px', type: 'dimension' }, compact: { value: '3px', type: 'dimension' } },
  },
  pins: {
    ink: { value: '#111111', type: 'color' },
    paper: { value: '#eeeeee', type: 'color' },
    line: { value: '{surface}', type: 'color', alpha: 0.2 },
    pad: { value: '{gap}', type: 'dimension' },
    'pad-edge': { by: 'mode', dark: { value: '{pad}', type: 'dimension' }, light: { value: '0px', type: 'dimension' } },
  },
};

const MODE = { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } } as const;
const BASE_AXES = { ...MODE, density: { default: 'comfortable', values: { comfortable: {}, compact: {} } } } as const;
const base: ThemeDefinition = {
  name: 'base',
  axes: BASE_AXES,
  semantics: { surface: { by: 'mode', dark: { ref: 'gray-900', type: 'color' }, light: { ref: 'gray-50', type: 'color' } } },
  pins: {
    'gray-50': { value: '#f5f5f5', type: 'color' },
    'gray-900': { value: '#111111', type: 'color' },
    'fg-on-accent': { value: '{gray-50}', type: 'color' },
    // Depends on both axes only through its reference chain (mode -> pad -> gap-by-density),
    // so a theme that overrides it with a flat literal narrows its own axis dependency.
    gap: { by: 'density', comfortable: { value: '10px', type: 'dimension' }, compact: { value: '6px', type: 'dimension' } },
    pad: { value: '{gap}', type: 'dimension' },
    'pad-edge': { by: 'mode', dark: { value: '{pad}', type: 'dimension' }, light: { value: '0px', type: 'dimension' } },
  },
};
const child: ThemeDefinition = { name: 'child', extends: 'base', pins: { 'gray-50': { value: '#ff0000', type: 'color' } } };
const grand: ThemeDefinition = {
  name: 'grand',
  extends: 'child',
  pins: { 'gray-900': { value: '#00ff00', type: 'color' }, 'pad-edge': { value: '7px', type: 'dimension' } },
};
// Explicit, not `{...base.pins, ...}`: aaa's own axes lack density, and spreading in base's
// density-varying pins would make it a theme that can't derive its own tokens standalone.
const aaa: ThemeDefinition = {
  name: 'aaa',
  axes: MODE,
  pins: {
    'gray-50': { value: '#f5f5f5', type: 'color' },
    'gray-900': { value: '#111111', type: 'color' },
    'fg-on-accent': { value: '{gray-50}', type: 'color' },
    surface: { value: '#123456', type: 'color' },
  },
};

const defs: Record<string, ThemeDefinition> = { base, child, grand, aaa };
const lookup = (n: string) => defs[n];
const input = (def: ThemeDefinition, isDefault = true) => ({ baked: bake(def, lookup), deps: axisDependencies(def, lookup), isDefault });
const css = emitCss([input(E)]);

type Attrs = Readonly<Record<string, string>>;

/** Custom properties as a browser computes them: `var()` substitutes where declared, and the result inherits. */
function computed(sheet: string, chain: readonly Attrs[]): Record<string, string> {
  const rules = [...sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
    sels: m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => ({
      root: s.startsWith(':root'),
      where: s.includes(':where('),
      attrs: [...s.matchAll(/\[data-wzl-([\w-]+)='([^']+)'\]/g)].map((p) => [p[1], p[2]] as const),
    })),
    decls: m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()] as const),
  }));
  let inherited: Record<string, string | null> = {};
  chain.forEach((attrs, depth) => {
    const winners = new Map<string, { spec: number; value: string }>();
    for (const r of rules) {
      const hits = r.sels.filter((s) => (!s.root || depth === 0) && s.attrs.every(([k, v]) => attrs[k] === v));
      if (hits.length === 0) continue;
      const spec = Math.max(...hits.map((s) => (s.root ? 1 : 0) + (s.where ? 0 : s.attrs.length)));
      for (const [p, value] of r.decls) if (spec >= (winners.get(p)?.spec ?? -1)) winners.set(p, { spec, value });
    }
    const out: Record<string, string | null> = { ...inherited };
    const done = new Set<string>();
    const resolving = new Set<string>();
    const get = (p: string): string | null => {
      const w = winners.get(p);
      if (!w || done.has(p)) return out[p] ?? null;
      if (resolving.has(p)) return '<cycle>';
      resolving.add(p);
      const v = w.value === 'initial' ? null : substitute(w.value, get);
      // A standard property invalid at computed-value time is unset, which an inherited one like color-scheme inherits.
      out[p] = v === null && !p.startsWith('--') ? (inherited[p] ?? null) : v;
      done.add(p);
      return out[p];
    };
    for (const p of winners.keys()) get(p);
    inherited = out;
  });
  return new Proxy({} as Record<string, string>, {
    get: (_, p: string) => inherited[p] ?? `<unset ${p}>`,
    ownKeys: () => Reflect.ownKeys(inherited),
    getOwnPropertyDescriptor: (_, p: string) => ({ enumerable: true, configurable: true, value: inherited[p] ?? `<unset ${p}>` }),
  });
}

/** Every token `def` derives at `at`, or the innermost element's selection, that the sheet computes differently. */
function wrong(sheet: string, def: ThemeDefinition, chain: readonly Attrs[], at?: Attrs): string[] {
  const sel = at ?? Object.fromEntries(Object.entries(chain[chain.length - 1]).filter(([k]) => k !== 'theme'));
  const { tokens } = derive(def, sel, lookup);
  const want = computed(`:root {\n${Object.entries(tokens).map(([n, t]) => `--wzl-${n}: ${cssValue(n, t)};`).join('\n')}\n}`, [{}]);
  const got = computed(sheet, chain);
  return Object.entries(want).filter(([p, v]) => got[p] !== v).map(([p, v]) => `${p}: got ${got[p]} want ${v}`);
}

describe('emitCss', () => {
  it('declares every token in :root, in order, with the default scheme and descriptions', () => {
    expect(css).toContain(':root {\n  color-scheme: dark;\n  /* The page. */\n  --wzl-surface: var(--wzl-ink);\n  --wzl-gap: 4px;\n');
    expect(css).toContain('  --wzl-line: color-mix(in srgb, var(--wzl-surface) 20%, transparent);\n');
  });

  it('refuses an axis value that is not an object, or whose scheme is not dark or light', () => {
    for (const values of [{ dark: {}, light: null }, { dark: { scheme: 'dark; } body { display: none' } }]) {
      const def = { ...E, axes: { mode: { default: 'dark', values } } } as unknown as ThemeDefinition;
      expect(() => emitCss([input(def)])).toThrow(/axis "mode": axis value "(light|dark)"/);
    }
  });

  it('keeps a description holding a comment end inside its comment', () => {
    const def = { ...E, pins: { ...E.pins, ink: { value: '#111111', type: 'color', description: 'Ends */ a { b: c } /* here.' } } };
    const sheet = emitCss([input(def)]);
    expect(sheet.replace(/\/\*[^]*?\*\//g, '')).not.toContain('a { b: c }');
  });

  it('writes a block per axis value: own values first, then what depends through a reference', () => {
    expect(css).toContain(
      "[data-wzl-theme='e'][data-wzl-mode='light'],\n[data-wzl-mode='light'] {\n  color-scheme: light;\n  --wzl-surface: var(--wzl-paper);\n  --wzl-pad-edge: 0px;\n  --wzl-line: color-mix(in srgb, var(--wzl-surface) 20%, transparent);\n}\n",
    );
    expect(css).toContain(
      "[data-wzl-theme='e'][data-wzl-density='compact'],\n[data-wzl-density='compact'] {\n  --wzl-gap: 3px;\n  --wzl\\.pad-edge\\.0: var(--wzl\\.mode\\=light)0px;\n  --wzl-pad-edge: var(--wzl\\.pad-edge\\.0, var(--wzl-pad));\n  --wzl-pad: var(--wzl-gap);\n}\n",
    );
  });

  it('puts a token that depends on two axes in the compound blocks, and in each axis block alone at the other axis default', () => {
    expect(css).toContain(
      "[data-wzl-theme='e'][data-wzl-mode='light'][data-wzl-density='compact'],\n[data-wzl-mode='light'][data-wzl-density='compact'] {\n  --wzl-pad-edge: 0px;\n}\n",
    );
    for (const attrs of [{ mode: 'light' }, { density: 'compact' }, { theme: 'e', mode: 'light' }] as Attrs[]) expect(wrong(css, E, [{}, attrs])).toEqual([]);
  });

  it('declares every token in the theme’s defaults block, so its subtree inside another theme inherits none of that theme’s', () => {
    const block = css.slice(css.indexOf(":where([data-wzl-theme='e']) {"));
    expect(block.slice(0, block.indexOf('}'))).toContain('--wzl-ink: #111111;');
  });

  it('emits a lone default theme exactly as before other themes were diffed against it', () => {
    expect(css).toBe(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'e.tokens.css'), 'utf8'));
  });

  it('redeclares a token whose reference reaches something a child overrides', () => {
    const sheet = emitCss([input(base), input(child, false)]);
    for (const mode of ['dark', 'light']) {
      expect(computed(sheet, [{}, { theme: 'child', mode }])['--wzl-fg-on-accent']).toBe('#ff0000');
    }
  });

  it('redeclares a token whose var() reference, with a fallback or inner spaces, reaches a token a theme changes', () => {
    for (const pad of ['var(--wzl-gap, 4px)', 'var( --wzl-gap)']) {
      const root: ThemeDefinition = { name: 'r', axes: MODE, pins: { gap: { value: '4px', type: 'dimension' }, pad: { value: pad, type: 'dimension' } } };
      const wide: ThemeDefinition = { name: 'w', extends: 'r', pins: { gap: { value: '8px', type: 'dimension' } } };
      const own = (def: ThemeDefinition, isDefault: boolean) => ({ baked: bake(def, () => root), deps: axisDependencies(def, () => root), isDefault });
      const sheet = emitCss([own(root, true), own(wide, false)]);
      const block = sheet.slice(sheet.indexOf(":root[data-wzl-theme='w'],"));
      expect(block.slice(0, block.indexOf('}'))).toContain(`--wzl-pad: ${pad};`);
    }
  });

  it('keeps an outer axis value on an element stamping only another axis', () => {
    const sheet = emitCss([input(base)]);
    expect(wrong(sheet, base, [{ mode: 'light' }, { density: 'compact' }], { mode: 'light', density: 'compact' })).toEqual([]);
    expect(wrong(sheet, base, [{ mode: 'light' }, { mode: 'dark' }, { density: 'compact' }], { mode: 'dark', density: 'compact' })).toEqual([]);
  });

  it('gives an element stamping an axis inside a non-default theme that theme\'s values there', () => {
    for (const sheet of [emitCss([input(base), input(child, false)]), emitCss([input(child, false), input(base)])]) {
      expect(wrong(sheet, child, [{}, { theme: 'child', mode: 'dark' }, { mode: 'light' }], { mode: 'light' })).toEqual([]);
      expect(wrong(sheet, child, [{ mode: 'light' }, { theme: 'child', mode: 'light' }, { density: 'compact' }], { mode: 'light', density: 'compact' })).toEqual([]);
      expect(wrong(sheet, base, [{}, { theme: 'child', mode: 'dark' }, { theme: 'base' }, { mode: 'light' }], { mode: 'light' })).toEqual([]);
    }
  });

  it('keeps what a non-default parent overrides in its own child', () => {
    const sheet = emitCss([input(base), input(child, false), input(grand, false)]);
    const got = computed(sheet, [{}, { theme: 'grand', mode: 'dark' }]);
    expect(got['--wzl-gray-50']).toBe('#ff0000');
    expect(got['--wzl-gray-900']).toBe('#00ff00');
    expect(got['--wzl-surface']).toBe('#00ff00');
  });

  it('lets another theme outrank the default in whichever order the two are emitted', () => {
    for (const sheet of [emitCss([input(aaa, false), input(base)]), emitCss([input(base), input(aaa, false)])]) {
      expect(computed(sheet, [{}, { theme: 'aaa', mode: 'light' }])['--wzl-surface']).toBe('#123456');
      expect(computed(sheet, [{ theme: 'aaa', mode: 'light' }])['--wzl-surface']).toBe('#123456');
    }
  });

  it('emits a default theme axis named toString, which the other theme lacks, as it emits any other', () => {
    const sheetFor = (axis: string) => {
      const tb: ThemeDefinition = {
        name: 'tb',
        axes: { ...MODE, [axis]: { default: 'a', values: { a: {}, b: {} } } },
        pins: { tone: { by: axis, a: { value: '1px', type: 'dimension' }, b: { value: '2px', type: 'dimension' } } },
      };
      const to: ThemeDefinition = { name: 'to', axes: MODE, pins: { tone: { value: '9px', type: 'dimension' } } };
      const own = (def: ThemeDefinition, isDefault: boolean) => ({ baked: bake(def), deps: axisDependencies(def), isDefault });
      return emitCss([own(tb, true), own(to, false)]);
    };
    expect(sheetFor('toString')).toBe(sheetFor('density').replaceAll('data-wzl-density', 'data-wzl-toString').replaceAll('--wzl\\.density', '--wzl\\.toString'));
  });

  it("reads an inherited token at an axis value only the other theme declares as the default theme's own default", () => {
    const d: ThemeDefinition = {
      name: 'd',
      axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } },
      pins: { t: { by: 'mode', dark: { value: '1px', type: 'dimension' }, light: { value: '2px', type: 'dimension' } } },
    };
    const x: ThemeDefinition = { name: 'x', extends: 'd', axes: { mode: { default: 'light', values: { sepia: {} } } } };
    const l = (n: string) => ({ d, x })[n];
    const own = (def: ThemeDefinition, isDefault: boolean) => ({ baked: bake(def, l), deps: axisDependencies(def, l), isDefault });
    const sheet = emitCss([own(d, true), own(x, false)]);
    expect(computed(sheet, [{}, { theme: 'x', mode: 'sepia' }])['--wzl-t']).toBe('1px');
    expect(computed(sheet, [{}, { theme: 'x' }])['--wzl-t']).toBe('2px');
  });

  it('resets the default theme inside a subtree of another theme', () => {
    const sheet = emitCss([input(base), input(child, false)]);
    const got = computed(sheet, [{}, { theme: 'child', mode: 'dark' }, { theme: 'base', mode: 'dark' }]);
    expect(got['--wzl-gray-50']).toBe('#f5f5f5');
    expect(got['--wzl-fg-on-accent']).toBe('#f5f5f5');
  });

  it('clears a token only an outer theme declares inside a subtree of a theme without it', () => {
    const extra: ThemeDefinition = { ...child, name: 'extra', pins: { ...child.pins, brand: { value: '#abcdef', type: 'color' } } };
    const sheet = emitCss([input(base), input(child, false), { ...input(extra, false) }]);
    expect(computed(sheet, [{}, { theme: 'extra', mode: 'dark' }])['--wzl-brand']).toBe('#abcdef');
    for (const inner of ['base', 'child']) {
      expect(computed(sheet, [{}, { theme: 'extra', mode: 'dark' }, { theme: inner, mode: 'dark' }])['--wzl-brand']).toBe('<unset --wzl-brand>');
    }
  });

  it('computes every token of every theme, at the root or nested, in either emission order', () => {
    const all = [base, child, grand, aaa];
    const sheets = [emitCss(all.map((d) => input(d, d === base))), emitCss([...all].reverse().map((d) => input(d, d === base)))];
    const failures: string[] = [];
    for (const sheet of sheets) {
      for (const def of all) {
        for (const mode of ['dark', 'light']) {
          for (const density of ['comfortable', 'compact']) {
            const el = { theme: def.name, mode, density };
            const chains = [[el], [{}, el], ...all.map((o) => [{}, { theme: o.name, mode, density }, el])];
            for (const chain of chains) failures.push(...wrong(sheet, def, chain).map((w) => `${JSON.stringify(chain)} ${w}`));
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('reads every token at its defaults on an element stamping only a theme, inside another theme', () => {
    const all = [base, child, grand, aaa];
    const sheet = emitCss(all.map((d) => input(d, d === base)));
    const failures: string[] = [];
    for (const def of all) {
      for (const outer of all) {
        const chain: Attrs[] = [{}, { theme: outer.name, mode: 'light', density: 'compact' }, { theme: def.name }];
        failures.push(...wrong(sheet, def, chain).map((w) => `${JSON.stringify(chain)} ${w}`));
      }
    }
    expect(failures).toEqual([]);
  });

  it('reads every token at its defaults on the root stamping a theme and only some axes, in either emission order', () => {
    const all = [base, child, grand, aaa];
    const sheets = [emitCss(all.map((d) => input(d, d === base))), emitCss([...all].reverse().map((d) => input(d, d === base)))];
    const failures: string[] = [];
    for (const sheet of sheets) {
      for (const def of all) {
        for (const el of [{}, { mode: 'light' }, { density: 'compact' }] as Attrs[]) {
          const chain = [{ theme: def.name, ...el }];
          failures.push(...wrong(sheet, def, chain).map((w) => `${JSON.stringify(chain)} ${w}`));
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('throws unless exactly one theme is the default', () => {
    expect(() => emitCss([input(base, false)])).toThrow(/exactly one default/);
    expect(() => emitCss([input(base), input(aaa)])).toThrow(/exactly one default/);
  });

  it('throws when two of its themes have axes whose names differ only by case', () => {
    const over = (name: string, axis: string) => input({ name, axes: { [axis]: { default: 'a', values: { a: {}, b: {} } } } }, name === 'one');
    expect(() => emitCss([over('one', 'density'), over('two', 'Density')])).toThrow(/"density" and "Density" differ only by case/);
  });

  it('throws when more than one axis carries a color scheme', () => {
    const two: ThemeDefinition = {
      name: 'two',
      axes: { ...MODE, contrast: { default: 'low', values: { low: {}, high: { scheme: 'dark' } } } },
      pins: { a: { value: '1px', type: 'dimension' } },
    };
    expect(() => emitCss([input(two)])).toThrow(/color scheme/);
  });

  it('resets color-scheme for an axis value without one when its siblings have one', () => {
    const dim: ThemeDefinition = {
      name: 'dim',
      axes: { mode: { default: 'dim', values: { dim: {}, light: { scheme: 'light' } } } },
      pins: { fg: { by: 'mode', dim: { value: '#999999', type: 'color' }, light: { value: '#000000', type: 'color' } } },
    };
    const sheet = emitCss([input(dim)]);
    expect(computed(sheet, [{}, { mode: 'light' }, { mode: 'dim' }])['color-scheme']).toBe('normal');
  });

  it('scopes a theme lacking an axis value to the scheme of its own default value, not a reset to normal', () => {
    const withHc: ThemeDefinition = {
      name: 'withHc',
      axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' }, hc: { scheme: 'dark' } } } },
      pins: { fg: { by: 'mode', dark: { value: '#eeeeee', type: 'color' }, light: { value: '#111111', type: 'color' }, hc: { value: '#ffffff', type: 'color' } } },
    };
    // No `hc`: falls back to the default's tokens for it, and should fall back to the default's scheme too.
    const other: ThemeDefinition = {
      name: 'other',
      axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
      pins: { fg: { by: 'mode', dark: { value: '#cccccc', type: 'color' }, light: { value: '#333333', type: 'color' } } },
    };
    const sheet = emitCss([input(withHc), input(other, false)]);
    expect(computed(sheet, [{}, { theme: 'other', mode: 'hc' }])['color-scheme']).toBe('dark');
  });
});

describe('emitCss for an element stamping an axis inside a theme that adds to it', () => {
  const d: ThemeDefinition = {
    name: 'd',
    axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
    semantics: { surface: { ref: 'ink', type: 'color' } },
    pins: { ink: { by: 'mode', dark: { value: '#111111', type: 'color' }, light: { value: '#eeeeee', type: 'color' } } },
  };
  const sepia: ThemeDefinition = {
    name: 'sepia',
    extends: 'd',
    axes: { mode: { default: 'dark', values: { sepia: { scheme: 'light' } } } },
    pins: { ink: { by: 'mode', sepia: { value: '#776655', type: 'color' } } },
  };
  const contrast: ThemeDefinition = {
    name: 'contrast',
    extends: 'd',
    axes: { contrast: { default: 'normal', values: { normal: {}, high: {} } } },
    pins: { ink: { by: 'contrast', high: { value: '#000000', type: 'color' } } },
  };
  const flipped: ThemeDefinition = {
    name: 'flipped',
    extends: 'd',
    axes: { mode: { default: 'dark', values: { light: { scheme: 'dark' } } } },
    pins: { ink: { by: 'mode', light: { value: '#dddddd', type: 'color' } } },
  };
  const chain: Record<string, ThemeDefinition> = { d, sepia, contrast, flipped };
  const l = (n: string) => chain[n];
  const own = (def: ThemeDefinition) => ({ baked: bake(def, l), deps: axisDependencies(def, l), isDefault: def === d });
  const sheet = emitCss([d, sepia, contrast, flipped].map(own));

  it('reads the theme at a value only it declares, its inherited alias included', () => {
    const got = computed(sheet, [{}, { theme: 'sepia', mode: 'dark' }, { mode: 'sepia' }]);
    expect(got['--wzl-ink']).toBe('#776655');
    expect(got['--wzl-surface']).toBe('#776655');
  });

  it('reads the theme on an axis only it declares', () => {
    const got = computed(sheet, [{}, { theme: 'contrast' }, { contrast: 'high' }]);
    expect(got['--wzl-ink']).toBe('#000000');
    expect(got['--wzl-surface']).toBe('#000000');
  });

  it("takes the enclosing theme's color scheme, at a value it adds and at one it shares", () => {
    expect(computed(sheet, [{}, { theme: 'sepia', mode: 'dark' }, { mode: 'sepia' }])['color-scheme']).toBe('light');
    expect(computed(sheet, [{}, { theme: 'flipped', mode: 'dark' }, { mode: 'light' }])['color-scheme']).toBe('dark');
    expect(computed(sheet, [{}, { mode: 'dark' }, { mode: 'light' }])['color-scheme']).toBe('light');
    expect(computed(sheet, [{}, { mode: 'light' }, { mode: 'sepia' }])['color-scheme']).toBe('dark');
  });

  it('keeps the default theme at its own default on a value only another theme declares', () => {
    const got = computed(sheet, [{}, { mode: 'light' }, { mode: 'sepia' }]);
    expect(got['--wzl-ink']).toBe('#111111');
  });
});

describe('emitCss with a ramp whose steps vary by axis', () => {
  it('declares an offset per axis value when every step of its ramp is pinned', () => {
    const hex = ['#f0f0f0', '#d0d0d0', '#a0a0a0', '#707070', '#404040', '#101010'];
    const def: ThemeDefinition = {
      name: 'd',
      axes: { density: { default: 'a', values: { a: {}, b: {} } } },
      ramps: {
        gray: { kind: 'lightness', steps: { by: 'density', a: ['1', '2', '3', '4'], b: ['1', '2', '3', '4', '5', '6'] }, lightness: [0.95, 0.2] },
      },
      semantics: { surface: { ramp: 'gray', step: '3' }, muted: { from: 'surface', offset: 1, dir: 'away' } },
      pins: Object.fromEntries(hex.map((h, i) => [`gray-${i + 1}`, { value: h, type: 'color' }])),
    };
    const sheet = emitCss([input(def)]);
    expect(computed(sheet, [{ density: 'a' }])['--wzl-muted']).toBe('#d0d0d0');
    expect(computed(sheet, [{ density: 'b' }])['--wzl-muted']).toBe('#707070');
    expect(wrong(sheet, def, [{ density: 'b' }])).toEqual([]);
  });
});

describe('emitManifest', () => {
  it('lists the default theme’s tokens in order with resolved default values', () => {
    const text = emitManifest(input(E));
    expect(text).toContain("  { name: '--wzl-surface', type: \"color\", group: \"surface\", defaultValue: \"#111111\", description: \"The page.\", hook: false },");
    expect(text.indexOf("'--wzl-surface'")).toBeLessThan(text.indexOf("'--wzl-ink'"));
  });

  it('writes every override hook after the tokens, marked as one', () => {
    const text = emitManifest(input(E));
    const first = TOKEN_HOOKS[0];
    expect(text).toContain(`  { name: '--wzl-${first.name}',`);
    for (const hook of TOKEN_HOOKS) {
      expect(text, hook.name).toContain(`'--wzl-${hook.name}', type: ${JSON.stringify(hook.type)}`);
      expect(text.indexOf(`'--wzl-${hook.name}'`), hook.name).toBeGreaterThan(
        text.indexOf("'--wzl-surface'"),
      );
    }
    // The fallback is the hook's whole contract: no theme declares it, so this
    // is the value in force until a consumer sets one.
    const swatch = TOKEN_HOOKS.find((h) => h.name === 'swatch-size')!;
    expect(swatch.value).toBe('28px');
    expect(text).toContain(`defaultValue: "28px", description: ${JSON.stringify(swatch.description)}, hook: true`);
  });
});

describe('emitThemes', () => {
  it('resolves every selection and carries the definition and the baked form', () => {
    const text = emitThemes([{ definition: E, baked: bake(E) }]);
    expect(text).toContain("'mode=light,density=compact'");
    expect(text).toContain("'--wzl-pad-edge': \"0px\"");
    expect(text).toContain('export const THEME_SOURCES');
    expect(text).toContain('export const BAKED_THEMES');
    expect(text).toMatch(/export type TokenName =\n {2}\| '--wzl-gap'/);
  });

  it('writes a selection key holding a quote, a backslash or a line break as the key it is', () => {
    const value = "it's\\a\nb";
    const def: ThemeDefinition = { name: 'q', axes: { mode: { default: value, values: { [value]: {} } } }, pins: { ink: { value: '#111111', type: 'color' } } };
    const text = emitThemes([{ definition: def, baked: bake(def) }]);
    const line = text.split('\n').find((l) => l.endsWith(': {') && l.startsWith('      '))!;
    expect(new Function(`return ${line.trim().slice(0, -3)};`)()).toBe(axisChoiceKey(def.axes!, {}));
  });

  it('keeps a theme or axis value named __proto__ as a key in the generated module', () => {
    const def: ThemeDefinition = {
      name: '__proto__',
      axes: { mode: { default: '__proto__', values: { ['__proto__']: {} } } },
      pins: { ink: { by: 'mode', ['__proto__']: { value: '#111111', type: 'color' } } },
    } as unknown as ThemeDefinition;
    const text = emitThemes([{ definition: def, baked: bake(def) }]);
    expect(text).not.toMatch(/(?<!\\)"__proto__":/);
    const sources = text.slice(text.indexOf('= ', text.indexOf('THEME_SOURCES')) + 2, text.indexOf(';\n', text.indexOf('THEME_SOURCES')));
    const back = new Function(`return ${sources};`)();
    expect(Object.keys(back)).toEqual(['__proto__']);
    expect(Object.keys(back.__proto__.axes.mode.values)).toEqual(['__proto__']);
  });

  it('takes a selection a child’s by leaves out from the parent, as resolveTheme does', () => {
    const parent: ThemeDefinition = { name: 'p', axes: MODE, pins: { backdrop: { value: 'none', type: 'gradient' } } };
    const kid: ThemeDefinition = { name: 'k', extends: 'p', pins: { backdrop: { by: 'mode', dark: { value: 'url(a.png)', type: 'gradient' } } } };
    const l = (n: string) => ({ p: parent, k: kid })[n];
    const text = emitThemes([parent, kid].map((definition) => ({ definition, baked: bake(definition, l) })));
    const selection = (key: string) => {
      const from = text.indexOf(`'${key}': {`, text.indexOf('"k": {'));
      return text.slice(from, text.indexOf('},', from));
    };
    expect(selection('mode=dark')).toContain(`'--wzl-backdrop': "url(a.png)"`);
    expect(selection('mode=light')).toContain(`'--wzl-backdrop': "none"`);
  });
});

describe('cssValue', () => {
  it('writes a referenced token\'s alpha at the precision the resolved record keeps', () => {
    expect(cssValue('hairline', { type: 'color', value: '{fg}', alpha: 0.125 })).toBe('color-mix(in srgb, var(--wzl-fg) 12.5%, transparent)');
    expect(cssValue('hairline', { type: 'color', value: '{fg}', alpha: 0.045 })).toBe('color-mix(in srgb, var(--wzl-fg) 4.5%, transparent)');
    expect(cssValue('hairline', { type: 'color', value: '{fg}', alpha: 0.18 })).toBe('color-mix(in srgb, var(--wzl-fg) 18%, transparent)');
  });
});
