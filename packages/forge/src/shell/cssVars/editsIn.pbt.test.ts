/**
 * Sorting a trial's theme edits for a save, on random mixes of token values (some the trial refuses, some with no
 * place in the theme) and font scale edits (some with a step reset or edited by hand): every theme edit is either
 * written or left out with a reason, and the saved definition resolves each written token at the trial's selection to
 * what the trial showed.
 */
import { THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { derive } from '@weasel-js/theme/engine';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { runs, tally, timeoutFor } from '../../pbt.fixture';
import { scaleValuesFor } from './themeScales';
import { chainOf } from './trialTheme';
import { applyEdits, editsIn } from './useThemeSave';

const RUNS = 100;
const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const chain = chainOf(weasel, () => undefined);
const TOKENS = ['--wzl-gray-50', '--wzl-surface-sunken', '--wzl-accent-strong', '--wzl-danger', '--wzl-bevel-raised', '--wzl-radius-md'];
const VALUES = ['#123456', '#abcdef', '3px', '#ff0000;', 'rgb(1, 2, 3', '', '{accent}'];
const factors = weasel.scales?.['font-size']?.factors as number[];
const fontSteps = (weasel.scales?.['font-size']?.steps as readonly string[]).map((step) => `--wzl-font-size-${step}`);
const SELECTIONS = [
  { mode: 'dark', density: 'comfortable' },
  { mode: 'light', density: 'compact' },
];

const mix = fc.record({
  selection: fc.constantFrom(...SELECTIONS),
  tokens: fc.dictionary(fc.constantFrom(...TOKENS), fc.constantFrom(...VALUES), { maxKeys: 4 }),
  scale: fc.option(
    fc.record({
      base: fc.integer({ min: 10, max: 20 }),
      ratio: fc.boolean(),
      // Each step: as generated, reset, emptied, or edited by hand.
      steps: fc.array(fc.constantFrom('generated', 'generated', 'reset', 'empty', 'hand'), { minLength: factors.length, maxLength: factors.length }),
    }),
  ),
});

describe('editsIn', () => {
  it('writes or leaves out every theme edit, and writes what the trial showed', async () => {
    const seen = tally();
    await fc.assert(
      fc.property(mix, ({ selection, tokens, scale }) => {
        const overrides: Record<string, string> = { ...tokens };
        const scales: Record<string, never> = {};
        if (scale) {
          const edit = { tokens: fontSteps, base: scale.base, rule: scale.ratio ? { kind: 'ratio' as const, ratio: 1.2 } : { kind: 'factors' as const, factors } };
          (scales as Record<string, unknown>).font = edit;
          (scaleValuesFor('font', edit) ?? []).forEach(([name, value], i) => {
            const how = scale.steps[i];
            if (how === 'generated') overrides[name] = value;
            else if (how === 'empty') overrides[name] = '';
            else if (how === 'hand') overrides[name] = '99px';
          });
        }
        const sorted = editsIn({ overrides, scales }, { chain, selection });
        const written = new Set([
          ...Object.keys(sorted.tokens).map((token) => `--wzl-${token}`),
          ...sorted.scales.flatMap((s) => [`${s.name} scale`, ...s.tokens]),
        ]);
        const left = new Set(sorted.leftOut.flatMap((l) => l.names));
        for (const l of sorted.leftOut) expect(l.reason).not.toBe('');
        const edits = [...Object.entries(overrides).filter(([, v]) => v.trim() !== '').map(([name]) => name), ...(scale ? ['font-size scale'] : [])];
        for (const name of edits) {
          expect([name, written.has(name) || left.has(name)]).toEqual([name, true]);
          expect([name, written.has(name) && left.has(name)]).toEqual([name, false]);
        }
        if (left.size > 0) seen.count('left out');
        if (written.size === 0) return;
        seen.count('written');
        if (sorted.scales.length > 0) seen.count('scale written');
        const saved = applyEdits(chain, sorted, selection);
        expect(saved.ok).toBe(true);
        if (!saved.ok) return;
        const derived = derive(saved.definition, selection).tokens;
        for (const name of written) {
          if (name.endsWith(' scale')) continue;
          expect([name, new Map(Object.entries(derived)).get(name.slice('--wzl-'.length))?.value]).toEqual([name, overrides[name]]);
        }
      }),
      runs(RUNS),
    );
    seen.atLeast('left out', 10);
    seen.atLeast('written', 10);
    seen.atLeast('scale written', 3);
  }, timeoutFor(RUNS, 50));
});
