/**
 * Property tests of a theme as a prefs schema and a store over it back as a theme, for random themes and chains
 * whose token names include `Object.prototype` members: the schema builds for any theme that resolves; a store
 * nothing was written to reads the theme and pins nothing; writing back what a leaf reads changes nothing the
 * theme resolves; and any name a token may take gives a schema that opens and round-trips a pin.
 */
import { parseColor, rgbaToHex } from '@weasel-js/paint';
import { openPrefsSync, prefLeaves, type PrefGroup } from '@weasel-js/prefs';
import { createMemoryAdapter } from '@weasel-js/storage';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { enumerateAxisChoices } from '../model/axes';
import { chainTheme, outcome, runs, tally, timeoutFor } from '../pbt.fixture';
import { resolveTheme, themeAxes } from '../model/resolveTheme';
import { defineTheme, type Theme } from '../model/theme';
import { prefOfCss } from './leaf';
import { themeFromPrefs, themePrefsPins, themePrefsValues } from './pins';
import { themeAxisOf, themeAxisPath, themePrefsSchema, themeTokenOf } from './schema';

const RUNS = 120;

/** `css` as hex when it is a color paint can read, else as written, a bare `0` as the `0px` a length leaf writes it
 *  back as. paint reads no `color-mix()` of `oklch()`. */
function asColor(css: string | undefined): string | undefined {
  if (css?.trim() === '0') return '0px';
  try {
    return css === undefined ? css : rgbaToHex(parseColor(css));
  } catch {
    return css;
  }
}
const unreadable = (css: string | undefined) => css !== undefined && css.startsWith('color-mix(') && asColor(css) === css;

const open = (schema: PrefGroup) => openPrefsSync(schema, { storage: createMemoryAdapter(), prefix: 't.' });

/** `theme` resolved at every selection of its axes, or null when it does not resolve somewhere. */
function resolvedEverywhere(theme: Theme): Map<string, Record<string, string>> | null {
  const out = new Map<string, Record<string, string>>();
  for (const sel of enumerateAxisChoices(themeAxes(theme))) {
    const r = outcome(() => resolveTheme(theme, sel));
    if (typeof r === 'string') return null;
    out.set(JSON.stringify(sel), r);
  }
  return out;
}

describe('themePrefsSchema and a store over it', () => {
  it('builds for any theme that resolves, and a store nothing was written to reads the theme and pins nothing', async () => {
    const t = tally();
    await fc.assert(fc.property(chainTheme, (theme) => {
      const base = resolvedEverywhere(theme);
      if (!base) return;
      t.count('resolves');
      const schema = themePrefsSchema(theme);
      const store = open(schema);
      expect(themePrefsPins(store)).toEqual({});
      for (const sel of enumerateAxisChoices(themeAxes(theme))) {
        for (const [axis, v] of Object.entries(sel)) store.set(themeAxisPath(axis), v);
        const css = base.get(JSON.stringify(sel))!;
        for (const [path, leaf] of prefLeaves(schema)) {
          if (themeAxisOf(path) !== undefined) continue;
          const name = `--wzl-${themeTokenOf(path)}`;
          if (!Object.hasOwn(css, name)) continue;
          t.count('leaf');
          expect({ path, value: store.get(path) }).toEqual({ path, value: prefOfCss(leaf, css[name]) });
        }
        expect(resolveTheme(themeFromPrefs(store, theme), sel)).toEqual(css);
      }
    }), runs(RUNS));
    t.atLeast('resolves', RUNS / 3);
    t.atLeast('leaf', 100);
  }, timeoutFor(RUNS, 40));

  it('writing back what an unscoped leaf reads changes nothing the theme resolves', async () => {
    const t = tally();
    await fc.assert(fc.property(chainTheme, fc.iterator(fc.boolean(), { minLength: Infinity }), (theme, pickLeaf) => {
      const base = resolvedEverywhere(theme);
      if (!base) return;
      const schema = themePrefsSchema(theme);
      const store = open(schema);
      for (const [path, leaf] of prefLeaves(schema)) {
        if (themeAxisOf(path) !== undefined || leaf.scopes !== undefined || store.get(path) === undefined) continue;
        if (!pickLeaf.next().value) continue;
        t.count('written');
        store.set(path, store.get(path));
      }
      const pinned = themeFromPrefs(store, theme);
      // A hook the theme leaves to its fallback resolves once written, to that fallback; only what it resolved before
      // is compared. A color leaf holds hex, so a color is compared as the color it is, not as its text.
      for (const sel of enumerateAxisChoices(themeAxes(theme))) {
        const before = base.get(JSON.stringify(sel))!;
        const after: Record<string, string> = resolveTheme(pinned, sel);
        const compared = Object.keys(before).filter((n) => !unreadable(before[n]));
        expect(Object.fromEntries(compared.map((n) => [n, asColor(after[n])]))).toEqual(Object.fromEntries(compared.map((n) => [n, asColor(before[n])])));
      }
    }), runs(RUNS));
    t.atLeast('written', 100);
  }, timeoutFor(RUNS, 40));

  it('opens over a token of any name a theme accepts, and round-trips a pin of it', async () => {
    const t = tally();
    // Names prefs would refuse as keys: an empty group, a group or a whole name of digits, the axes' own key.
    const edge = fc.constantFrom('-brand', '-', '--x', '2-up', '42', '0', '4294967295', 'axis', 'axis-x', '_', 'constructor-x');
    const safe = fc.stringMatching(/^[A-Za-z0-9_-]{1,8}$/).filter((name) => name !== '__proto__');
    await fc.assert(fc.property(fc.oneof(edge, safe), (name) => {
      const theme = defineTheme({ name: 'odd', extends: null, pins: { [name]: { value: '#102030', type: 'color' } } });
      const schema = themePrefsSchema(theme);
      const store = open(schema);
      const path = [...prefLeaves(schema).keys()].find((key) => themeAxisOf(key) === undefined && themeTokenOf(key) === name);
      expect(path, name).toBeDefined();
      store.set(path!, '#405060');
      expect(themePrefsPins(store)[name]).toBe('#405060');
      expect(resolveTheme(themeFromPrefs(store, theme))[`--wzl-${name}` as '--wzl-accent']).toBe('#405060');
      const group = themePrefsValues(store, theme).values[path!.slice(0, path!.indexOf('.'))] as Record<string, unknown>;
      expect(group[path!.slice(path!.indexOf('.') + 1)]).toBe('#405060');
      t.count('name');
    }), runs(RUNS));
    t.atLeast('name', RUNS);
  }, timeoutFor(RUNS, 40));
});
