import { type AxisDefs, THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { httpThemeApi, type ThemeApi } from '@weasel-js/theme/engine';
import { useMemo, useState } from 'react';
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { TokenScale } from '@weasel-js/labkit';
import type { StoryGlobals } from '../../protocol/messages';
import { type CssOverrides, isUnset } from './overrides';
import { applyScaleEdits, type ScaleEdit } from './saveScales';
import { applyTokenEdits, canSave, unpinTokens } from './saveTokens';
import { useTrialSelection } from './useTrialSelection';
import type { VarsHistory, VarsState } from './varsHistory';

export const THEME_NAME = 'weasel';
export const TOKEN_PREFIX = '--wzl-';
const NO_AXES: AxisDefs = {};

const FILE = `themes/${THEME_NAME}.json`;

/**
 * The definition this page last wrote. A save whose tokens were not regenerated leaves `THEME_SOURCES` behind the
 * file, so the file holding what this page wrote does not mean someone else changed it.
 */
let lastWritten: ThemeDefinition | undefined;
const isKnown = (definition: ThemeDefinition) =>
  deepEqual(definition, THEME_SOURCES[THEME_NAME]) || (lastWritten !== undefined && deepEqual(definition, lastWritten));

type Notice = { readonly outcome: 'saved' | 'error'; readonly text: string };

/** How far a save got: reading the file, applying the edits to it, writing it, or clearing what it wrote. */
type Stage = 'read' | 'edit' | 'write' | 'clear';

/** What a save that threw at `stage` says. Only a request that never reached the dev server is one it did not answer. */
function failure(stage: Stage, error: unknown): string {
  const why = error instanceof Error ? error.message : String(error);
  switch (stage) {
    case 'read':
    case 'write':
      // fetch rejects with a TypeError when no answer comes; an answer it could not use is any other error.
      return error instanceof TypeError
        ? `Saving needs forge's dev server, which did not answer: ${why}`
        : `forge's dev server could not ${stage} ${FILE}: ${why}`;
    case 'edit':
      return `The edits could not be applied to ${FILE}, so nothing was written: ${why}`;
    case 'clear':
      return `Saved to ${FILE}, but the trial’s edits could not be cleared: ${why}`;
  }
}

/** An edited scale, and the steps of it that still hold what its edit generated. */
export interface UnsavedScale {
  /** The scale's name in the definition. */
  readonly name: string;
  /** The panel's group for it, which its edit is kept under. */
  readonly group: string;
  /** The steps the edit writes. A step edited by hand after the scale is saved as a token edit of its own. */
  readonly tokens: readonly string[];
  readonly edit: ScaleEdit;
}

export interface ThemeSaveOptions {
  /** The globals the trial renders under, which pick the axis values a save writes into. */
  readonly globals: StoryGlobals;
  /** Where a save goes. Defaults to the dev server's theme store. */
  readonly themeApi: ThemeApi | undefined;
  readonly scales: readonly UnsavedScale[];
  readonly overrides: CssOverrides;
  readonly history: VarsHistory;
}

export interface ThemeSave {
  /** Whether any edit has a place in the definition to be saved to. */
  readonly pending: boolean;
  readonly saving: boolean;
  readonly notice: Notice | null;
  save(): Promise<void>;
}

/**
 * Saves a trial's edits into the theme's definition file: each scale edit, and each token edited by hand, written where
 * the definition writes its value out or pinned over what it derives. An override the theme has no token for, or one
 * whose branch the trial's globals do not pick, stays the trial's own.
 */
export function useThemeSave({ globals, themeApi, scales, overrides, history }: ThemeSaveOptions): ThemeSave {
  const definition = THEME_SOURCES[THEME_NAME];
  const selection = useTrialSelection(definition?.axes ?? NO_AXES, globals);
  const tokens = useMemo(() => {
    if (!definition) return {};
    const generated = new Set(scales.flatMap((scale) => scale.tokens));
    return Object.fromEntries(
      Object.entries(overrides).flatMap(([name, value]) => {
        if (!name.startsWith(TOKEN_PREFIX) || generated.has(name) || isUnset(value)) return [];
        const token = name.slice(TOKEN_PREFIX.length);
        return canSave(definition, token, selection) ? [[token, value]] : [];
      }),
    );
  }, [definition, selection, scales, overrides]);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const save = async () => {
    setSaving(true);
    setNotice(null);
    let stage: Stage = 'read';
    const before = history.current();
    try {
      const api = themeApi ?? httpThemeApi();
      const stored = await api.get(THEME_NAME);
      stage = 'edit';
      if (!isKnown(stored.definition)) {
        setNotice({ outcome: 'error', text: `${FILE} has changed since this page loaded. Reload to edit against it.` });
        return;
      }
      const scaled = applyScaleEdits(stored.definition, Object.fromEntries(scales.map((s) => [s.name, s.edit])), selection);
      // A step pinned before the scale was edited would go back to its pin once the save clears its override.
      const generated = scales.flatMap((scale) => scale.tokens.map((name) => name.slice(TOKEN_PREFIX.length)));
      const freed = scaled.ok ? unpinTokens(scaled.definition, generated, selection) : scaled;
      const next = freed.ok ? applyTokenEdits(freed.definition, tokens, selection) : freed;
      if (!next.ok) {
        setNotice({ outcome: 'error', text: next.message });
        return;
      }
      stage = 'write';
      const result = await api.put(THEME_NAME, next.definition, stored.hash);
      if (result.status === 'conflict') {
        setNotice({ outcome: 'error', text: `${FILE} changed on disk while saving. Nothing was written; reload to edit against it.` });
        return;
      }
      if (result.status === 'invalid') {
        setNotice({ outcome: 'error', text: result.message });
        return;
      }
      lastWritten = next.definition;
      if (!result.regenerated && result.problems.length > 0) {
        // The trial's frame still has the old tokens, so its overrides are all that shows the edits.
        const why = result.problems.join('; ');
        setNotice({ outcome: 'error', text: `Saved to ${FILE}, but the tokens were not regenerated: ${why}. The edits stay in the trial.` });
        return;
      }
      stage = 'clear';
      // What was saved is the theme's own now, so nothing from before the save has a value to go back to. An edit
      // made while the save was out wrote no part of it: it stays, as one step back to the saved state.
      const saved = new Map(
        [...scales.flatMap((scale) => scale.tokens), ...Object.keys(tokens).map((token) => `${TOKEN_PREFIX}${token}`)].map(
          (name) => [name, getOwn(overrides, name)],
        ),
      );
      const unsaved = (group: string, scale: TokenScale) =>
        !scales.some((s) => s.group === group && deepEqual({ base: scale.base, rule: scale.rule }, s.edit));
      const unsavedOf = (state: VarsState): VarsState => ({
        overrides: Object.fromEntries(Object.entries(state.overrides).filter(([name, value]) => saved.get(name) !== value)),
        scales: Object.fromEntries(Object.entries(state.scales).filter(([group, scale]) => unsaved(group, scale))),
      });
      const base = unsavedOf(before);
      const now = unsavedOf(history.current());
      // Straight to `now`: going by `base` would clear an in-flight edit from the frame, then put it back.
      if (deepEqual(base, now)) history.reset(now);
      else history.reset(now, base);
      setNotice({ outcome: 'saved', text: `Saved to ${FILE}.` });
    } catch (e) {
      setNotice({ outcome: 'error', text: failure(stage, e) });
    } finally {
      setSaving(false);
    }
  };

  return {
    pending: scales.length > 0 || Object.keys(tokens).length > 0,
    saving,
    notice,
    save,
  };
}
