import type { AxisChoice, ThemeDefinition } from '@weasel-js/theme';
import { httpThemeApi, type ThemeApi } from '@weasel-js/theme/engine';
import { useMemo, useState } from 'react';
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { TokenScale } from '@weasel-js/labkit';
import { isUnset } from './overrides';
import { applyScaleEdits, type ScaleEditResult } from './saveScales';
import { applyTokenEdits, canSave, unpinTokens } from './saveTokens';
import { scaleTokens, type UnsavedScale, unsavedScales } from './themeScales';
import { fileOf, isKnown, noteGenerated, noteWritten, TOKEN_PREFIX, type TrialTheme } from './trialTheme';
import type { VarsHistory, VarsState } from './varsHistory';

type Notice = { readonly outcome: 'saved' | 'error'; readonly text: string };

/** How far a save got: reading the file, applying the edits to it, writing it, or clearing what it wrote. */
type Stage = 'read' | 'edit' | 'write' | 'clear';

/** What a save that threw at `stage` says. Only a request that never reached the dev server is one it did not answer. */
function failure(stage: Stage, error: unknown, file: string): string {
  const why = error instanceof Error ? error.message : String(error);
  switch (stage) {
    case 'read':
    case 'write':
      // fetch rejects with a TypeError when no answer comes; an answer it could not use is any other error.
      return error instanceof TypeError
        ? `Saving needs forge's dev server, which did not answer: ${why}`
        : `forge's dev server could not ${stage} ${file}: ${why}`;
    case 'edit':
      return `The edits could not be applied to ${file}, so nothing was written: ${why}`;
    case 'clear':
      return `Saved to ${file}, but the trial’s edits could not be cleared: ${why}`;
  }
}

export interface ThemeSaveOptions {
  /** The theme the trial shows, whose definition a save writes into at the axis values the trial shows. */
  readonly theme: TrialTheme;
  /** Where a save goes. Defaults to the dev server's theme store. */
  readonly themeApi: ThemeApi | undefined;
  /** The trial's edits as last rendered. A save writes them as `history` holds them committed. */
  readonly state: VarsState;
  readonly history: VarsHistory;
}

export interface ThemeSave {
  /** Whether any edit has a place in the definition to be saved to. */
  readonly pending: boolean;
  /** Whether there are theme edits and the trial's theme has no definition file to save them to. */
  readonly unsavable: boolean;
  readonly saving: boolean;
  readonly notice: Notice | null;
  save(): Promise<void>;
}

/** What a save writes: each scale edit, and each token edited by hand by its name without the prefix. */
interface ThemeEdits {
  readonly scales: readonly UnsavedScale[];
  readonly tokens: Readonly<Record<string, string>>;
}

const isEmpty = ({ scales, tokens }: ThemeEdits): boolean => scales.length === 0 && Object.keys(tokens).length === 0;

/** The edits in `state` that `theme`'s definition has a place for. */
function editsIn({ overrides, scales: edited }: VarsState, { definition, selection }: TrialTheme): ThemeEdits {
  if (!definition) return { scales: [], tokens: {} };
  const scales = unsavedScales(edited, overrides);
  const generated = new Set(scales.flatMap((scale) => scale.tokens));
  const tokens = Object.entries(overrides).flatMap(([name, value]) => {
    if (!name.startsWith(TOKEN_PREFIX) || generated.has(name) || isUnset(value)) return [];
    const token = name.slice(TOKEN_PREFIX.length);
    return canSave(definition, token, selection) ? [[token, value] as const] : [];
  });
  return { scales, tokens: Object.fromEntries(tokens) };
}

/** `definition` with `edits` written into it. */
function applyEdits(definition: ThemeDefinition, { scales, tokens }: ThemeEdits, selection: AxisChoice): ScaleEditResult {
  const scaled = applyScaleEdits(definition, Object.fromEntries(scales.map((s) => [s.name, s.edit])), selection);
  if (!scaled.ok) return scaled;
  // A step pinned before the scale was edited would go back to its pin once the save clears its override.
  const generated = scales.flatMap((scale) => scale.tokens.map((name) => name.slice(TOKEN_PREFIX.length)));
  const freed = unpinTokens(scaled.definition, generated, selection);
  return freed.ok ? applyTokenEdits(freed.definition, tokens, selection) : freed;
}

/**
 * What a state holds once `edits`, saved from `before`, are the theme's own. A scale edited since keeps every step,
 * though one may hold the string that was saved: without all of them the edit could not be saved as a scale.
 */
function withoutSaved({ scales, tokens }: ThemeEdits, before: VarsState): (state: VarsState) => VarsState {
  const names = [...scales.flatMap((scale) => scale.tokens), ...Object.keys(tokens).map((token) => `${TOKEN_PREFIX}${token}`)];
  const saved = new Map(names.map((name) => [name, getOwn(before.overrides, name)]));
  const savedGroups = new Set(scales.map((scale) => scale.group));
  const asEdit = (scale: TokenScale | undefined) => scale && { base: scale.base, rule: scale.rule };
  return (state) => {
    const since = new Set(
      Object.entries(state.scales).flatMap(([group, scale]) => (deepEqual(asEdit(scale), asEdit(getOwn(before.scales, group))) ? [] : [group])),
    );
    const steps = new Set([...since].flatMap(scaleTokens));
    return {
      overrides: Object.fromEntries(Object.entries(state.overrides).filter(([name, value]) => steps.has(name) || saved.get(name) !== value)),
      scales: Object.fromEntries(Object.entries(state.scales).filter(([group]) => since.has(group) || !savedGroups.has(group))),
    };
  };
}

/**
 * Writes `edits` into `theme`'s file, naming each stage as it starts to `at`. Returns why the trial keeps its edits, or
 * null when the theme now carries them.
 */
async function writeEdits(api: ThemeApi, { name, selection }: TrialTheme, edits: ThemeEdits, at: (stage: Stage) => void): Promise<string | null> {
  const file = fileOf(name);
  const stored = await api.get(name);
  at('edit');
  if (!isKnown(name, stored.definition)) return `${file} has changed since this page loaded. Reload to edit against it.`;
  const next = applyEdits(stored.definition, edits, selection);
  if (!next.ok) return next.message;
  at('write');
  const result = await api.put(name, next.definition, stored.hash);
  if (result.status === 'conflict') return `${file} changed on disk while saving. Nothing was written; reload to edit against it.`;
  if (result.status === 'invalid') return result.message;
  noteWritten(name, next.definition);
  if (!result.regenerated && result.problems.length > 0) {
    // The trial's frame still has the old tokens, so its overrides are all that shows the edits.
    return `Saved to ${file}, but the tokens were not regenerated: ${result.problems.join('; ')}. The edits stay in the trial.`;
  }
  noteGenerated(name, next.definition);
  return null;
}

/**
 * Saves a trial's edits into the theme's definition file: each scale edit, and each token edited by hand, written where
 * the definition writes its value out or pinned over what it derives. An override the theme has no token for, or one
 * whose branch the trial's globals do not pick, stays the trial's own, as every edit does under a theme with no
 * definition file.
 */
export function useThemeSave({ theme, themeApi, state, history }: ThemeSaveOptions): ThemeSave {
  const pending = useMemo(() => !isEmpty(editsIn(state, theme)), [state, theme]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const save = async () => {
    const file = fileOf(theme.name);
    const before = history.committed();
    const edits = editsIn(before, theme);
    if (isEmpty(edits)) return;
    setSaving(true);
    setNotice(null);
    let stage: Stage = 'read';
    try {
      const refused = await writeEdits(themeApi ?? httpThemeApi(), theme, edits, (next) => {
        stage = next;
      });
      if (refused !== null) {
        setNotice({ outcome: 'error', text: refused });
        return;
      }
      stage = 'clear';
      history.settle(before, withoutSaved(edits, before));
      setNotice({ outcome: 'saved', text: `Saved to ${file}.` });
    } catch (e) {
      setNotice({ outcome: 'error', text: failure(stage, e, file) });
    } finally {
      setSaving(false);
    }
  };

  const unsavable =
    theme.definition === undefined &&
    Object.entries(state.overrides).some(([name, value]) => name.startsWith(TOKEN_PREFIX) && !isUnset(value));
  return { pending, unsavable, saving, notice, save };
}
