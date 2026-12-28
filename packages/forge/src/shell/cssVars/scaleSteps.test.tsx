import { createMemoryAdapter, Persistence, TrialIdContext } from '@weasel-js/labkit';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import { type AxisChoice, THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { derive, type ScaleDef } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { scalesFor } from './themeScales';
import { chainOf, type TrialTheme } from './trialTheme';
import { applyEdits, editsIn } from './useThemeSave';
import { useThemeTokens } from './useThemeTokens';
import { useVarsEdits, type VarsEdits } from './useVarsEdits';

const weasel = THEME_SOURCES.weasel as ThemeDefinition;
const steps = weasel.scales!.space!.steps as readonly string[];
const DARK: AxisChoice = { mode: 'dark', density: 'comfortable' };

/** A theme that extends weasel and has a `space` scale of its own. */
function spaced(names: ScaleDef['steps'], selection = DARK): TrialTheme {
  const definition: ThemeDefinition = { name: 'child', extends: 'weasel', scales: { space: { steps: names, base: 2, step: 2 } } };
  return { name: 'child', chain: chainOf(definition, () => weasel), selection };
}
const PLAIN: TrialTheme = { name: 'weasel', chain: chainOf(weasel, () => undefined), selection: DARK };
const names = (of: readonly string[]) => of.map((step) => `--wzl-space-${step}`);

/** One trial's edits, which `show` moves to another theme. */
async function mount(first: TrialTheme) {
  let edits!: VarsEdits;
  function Probe({ theme }: { theme: TrialTheme }) {
    edits = useVarsEdits(theme);
    return null;
  }
  const storage = createMemoryAdapter();
  const tree = (theme: TrialTheme) => (
    <Persistence storageKey="steps-test" storage={storage}>
      <TrialIdContext.Provider value="t1">
        <Probe theme={theme} />
      </TrialIdContext.Provider>
    </Persistence>
  );
  const { rerender } = render(tree(first));
  await waitFor(() => expect(edits).toBeDefined());
  const shown = (theme: TrialTheme) => {
    const tokens = renderHook(() => useThemeTokens(theme, [])).result.current;
    return scalesFor(new Map(tokens.map((t) => [t.name, edits.overrides[t.name] ?? t.value])), edits.overrides, edits.edited, theme).space;
  };
  return {
    shown,
    state: () => ({ overrides: edits.overrides, scales: edits.edited }),
    editBase: (theme: TrialTheme, base: number) => {
      const next = { ...shown(theme)!, base };
      return act(async () => edits.editScale('space', next));
    },
    show: (theme: TrialTheme) => rerender(tree(theme)),
  };
}

/** What each space token derives to once `state` is saved into `theme`. */
function savedSteps(theme: TrialTheme, state: Parameters<typeof editsIn>[0], of: readonly string[]) {
  const edits = editsIn(state, theme);
  expect(edits.leftOut).toEqual([]);
  const saved = applyEdits(theme.chain!, edits, theme.selection);
  if (!saved.ok) throw new Error(saved.message);
  const { tokens } = derive(saved.definition, theme.selection, theme.chain!.lookup);
  return Object.fromEntries(names(of).map((name) => [name, tokens[name.slice('--wzl-'.length)]?.value]));
}

describe('a scale edit in a theme with steps of its own', () => {
  const cases: [string, readonly string[]][] = [
    ['a step weasel’s lacks', [...steps, '9']],
    ['weasel’s steps in another order', [...steps].reverse()],
  ];
  for (const [what, own] of cases) {
    it(`previews every step and saves what it previewed: ${what}`, async () => {
      const theme = spaced(own);
      const trial = await mount(theme);
      expect(trial.shown(theme)?.tokens).toEqual(names(own));
      await trial.editBase(theme, 5);
      const { overrides } = trial.state();
      expect(overrides).toEqual(Object.fromEntries(names(own).map((name, i) => [name, `${5 + 2 * i}px`])));
      expect(savedSteps(theme, trial.state(), own)).toEqual(overrides);
    });
  }

  it('is refused, its steps with it, once the trial shows a theme whose scale has other steps', async () => {
    for (const own of [[...steps, '9'], [...steps].reverse()]) {
      const theme = spaced(own);
      const trial = await mount(PLAIN);
      await trial.editBase(PLAIN, 5);
      trial.show(theme);
      const edits = editsIn(trial.state(), theme);
      expect(edits).toMatchObject({ scales: [], tokens: {} });
      expect(edits.leftOut).toEqual([{ names: ['space scale', ...names(steps)], reason: 'its steps no longer match the theme’s' }]);
      expect(trial.shown(theme)?.tokens).toEqual(names(own));
      // Back under the theme it was made in, it saves.
      expect(savedSteps(PLAIN, trial.state(), steps)).toEqual(trial.state().overrides);
    }
  });

  it('is refused where the steps differ by an axis whose value is not known', async () => {
    const byMode = { by: 'mode', dark: steps, light: [...steps].reverse() };
    const known = spaced(byMode);
    const trial = await mount(known);
    await trial.editBase(known, 5);
    expect(savedSteps(known, trial.state(), steps)).toEqual(trial.state().overrides);
    const unknown = spaced(byMode, { density: 'comfortable' });
    expect(editsIn(trial.state(), unknown).leftOut).toEqual([{ names: [expect.stringContaining('scale'), ...names(steps)], reason: 'its steps no longer match the theme’s' }]);
  });
});
