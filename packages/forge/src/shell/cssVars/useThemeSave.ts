import type { AxisChoice, ThemeDefinition } from '@weasel-js/theme';
import { httpThemeApi, type ThemeApi } from '@weasel-js/theme/engine';
import { useCallback, useEffect, useId, useMemo, useSyncExternalStore } from 'react';
import { deepEqual, getOwn, setOwn } from '@weasel-js/registry';
import { inForce, isUnset } from './overrides';
import { applyScaleEdits, type ScaleEditResult } from './saveScales';
import { applyTokenEdits, unpinTokens } from './saveTokens';
import { editedScales, type UnsavedScale } from './themeScales';
import { chainOf, isKnown, noteGenerated, noteWritten, type ShownTheme, TOKEN_PREFIX, type ThemeChain, type TrialTheme } from './trialTheme';
import type { VarsHistory } from './varsHistory';
import type { VarsState } from './varsState';
import { isSameTheme, type Notice, type SaveAttempt, trialSaveKey } from './saveRecords';
import { useSaveRecords } from './cssVarsState';
import { useNoteShownTheme } from './shownThemes';


/** How far a save got: reading the file, applying the edits to it, writing it, or clearing what it wrote. */
type Stage = 'read' | 'edit' | 'write' | 'clear';

/** What a message calls the theme `name`, whose file only the theme store knows the place of. */
const called = (name: string): string => `the ${name} theme`;

/** What a save that threw at `stage` says. Only a request that never reached the dev server is one it did not answer. */
function failure(stage: Stage, error: unknown, theme: string): string {
  const why = error instanceof Error ? error.message : String(error);
  switch (stage) {
    case 'read':
    case 'write':
      // fetch rejects with a TypeError when no answer comes; an answer it could not use is any other error.
      return error instanceof TypeError
        ? `Saving needs forge's dev server, which did not answer: ${why}`
        : `forge's dev server could not ${stage} ${theme}: ${why}`;
    case 'edit':
      return `The edits could not be applied to ${theme}, so nothing was written: ${why}`;
    case 'clear':
      return `Saved to ${theme}, but the trial’s edits could not be cleared: ${why}`;
  }
}

export interface ThemeSaveOptions {
  /** The theme the trial shows, whose definition a save writes into at the axis values the trial shows. */
  readonly theme: TrialTheme;
  /** Where a save goes. Defaults to the dev server's theme store. */
  readonly themeApi: ThemeApi | undefined;
  /** The trial's edits, saved and offered to save as committed, without a drag under way. */
  readonly history: VarsHistory;
  /** The trial the edits are of, whose last save's outcome is kept with it. Null for a panel outside any trial. */
  readonly trialId?: string | null;
}

/** Edits a save leaves in the trial, and why. */
export interface LeftOut {
  /** The variables, or for a scale its name and `scale`. */
  readonly names: readonly string[];
  readonly reason: string;
}

export interface ThemeSave {
  /** Whether any edit has a place in the definition to be saved to. */
  readonly pending: boolean;
  /** The theme edits a save would leave in the trial, each with its reason. */
  readonly leftOut: readonly LeftOut[];
  /** Whether there are theme edits and the trial's theme has no definition file to save them to. */
  readonly unsavable: boolean;
  /** Whether a save of the trial is in flight, from this panel or an earlier one of the trial. */
  readonly saving: boolean;
  /** What the trial's last save said, while the theme, its axis values, and the committed edits are the ones it was about. */
  readonly notice: Notice | null;
  save(): Promise<void>;
}

/**
 * Every theme edit in a state, each either written, as a scale or as a token edited by hand (by its name without the
 * prefix), or left out with its reason.
 */
export interface ThemeEdits {
  readonly scales: readonly UnsavedScale[];
  readonly tokens: Readonly<Record<string, string>>;
  readonly leftOut: readonly LeftOut[];
  /** The theme's own definition with `scales` and `tokens` written into it; undefined for a theme with none. */
  readonly definition: ThemeDefinition | undefined;
}

/** The edits of a {@link ThemeEdits} that are written. */
type Writes = Pick<ThemeEdits, 'scales' | 'tokens'>;

const isEmpty = ({ scales, tokens }: Writes): boolean => scales.length === 0 && Object.keys(tokens).length === 0;

/** Why a write was refused, as a reason beside the names it left out. */
const reasonOf = (message: string): string => message.replace(/^Cannot save: /, '').replace(/\.$/, '');

const scaleLabel = (name: string): string => `${name} scale`;

/**
 * Sorts every theme edit in `state` into what a save writes into the theme's own definition and what it leaves out.
 * An emptied field is no edit: the trial shows the theme's value there. A value the trial does not take is left out,
 * as is a scale the definition refuses, with the steps still holding what it generated; a step holding anything else
 * is a hand edit and is pinned. The edits are taken one at a time, scales first, each only where {@link applyEdits}
 * writes it with those already taken, so what this returns always saves.
 */
export function editsIn({ overrides, scales: edited }: VarsState, theme: ShownTheme): ThemeEdits {
  const { chain, selection } = theme;
  const leftOut: LeftOut[] = [];
  const named = Object.entries(overrides).filter(([name, value]) => name.startsWith(TOKEN_PREFIX) && !isUnset(value));
  const scaled = editedScales(edited, overrides, theme);
  if (!chain) {
    const names = [...scaled.map((scale) => scaleLabel(scale.name)), ...named.map(([name]) => name)];
    return { scales: [], tokens: {}, leftOut: names.length > 0 ? [{ names, reason: 'this theme has no file to save to' }] : [], definition: undefined };
  }
  const refused = named.filter(([name, value]) => !inForce(name, value)).map(([name]) => name);
  if (refused.length > 0) leftOut.push({ names: refused, reason: 'the trial does not take the value, so it shows the theme’s' });

  let { definition } = chain;
  const scales: UnsavedScale[] = [];
  const held = new Set<string>();
  for (const { refused: why, ...scale } of scaled) {
    for (const token of scale.tokens) held.add(token);
    const tried: ScaleEditResult = why === null ? applyEdits(chain, { scales: [...scales, scale], tokens: {} }, selection) : { ok: false, message: why };
    if (tried.ok) {
      definition = tried.definition;
      scales.push(scale);
    } else leftOut.push({ names: [scaleLabel(scale.name), ...scale.tokens], reason: reasonOf(tried.message) });
  }

  const hand = named.filter(([name, value]) => inForce(name, value) && !held.has(name)).map(([name, value]) => [name.slice(TOKEN_PREFIX.length), value] as const);
  const all = applyEdits(chain, { scales, tokens: Object.fromEntries(hand) }, selection);
  if (all.ok) return { scales, tokens: Object.fromEntries(hand), leftOut, definition: all.definition };
  const tokens: Record<string, string> = {};
  for (const [token, value] of hand) {
    const tried = applyEdits(chain, { scales, tokens: Object.fromEntries([...Object.entries(tokens), [token, value]]) }, selection);
    if (tried.ok) {
      definition = tried.definition;
      setOwn(tokens, token, value);
    } else leftOut.push({ names: [`${TOKEN_PREFIX}${token}`], reason: reasonOf(tried.message) });
  }
  return { scales, tokens, leftOut, definition };
}

/** `chain`'s own definition with `edits` written into it at `selection`. */
export function applyEdits({ definition, lookup }: ThemeChain, { scales, tokens }: Writes, selection: AxisChoice): ScaleEditResult {
  const scaled = applyScaleEdits(definition, Object.fromEntries(scales.map((s) => [s.name, s.edit])), selection, lookup);
  if (!scaled.ok) return scaled;
  // A step pinned before the scale was edited would go back to its pin once the save clears its override.
  const generated = scales.flatMap((scale) => scale.tokens.map((name) => name.slice(TOKEN_PREFIX.length)));
  const freed = unpinTokens(scaled.definition, generated, selection, lookup);
  return freed.ok ? applyTokenEdits(freed.definition, tokens, selection, lookup) : freed;
}

/**
 * What a state holds once `edits`, saved from `before`, are the theme's own. A scale edited since keeps every step,
 * though one may hold the string that was saved: without all of them the edit could not be saved as a scale.
 */
function withoutSaved({ scales, tokens }: ThemeEdits, before: VarsState): (state: VarsState) => VarsState {
  const names = [...scales.flatMap((scale) => scale.tokens), ...Object.keys(tokens).map((token) => `${TOKEN_PREFIX}${token}`)];
  const saved = new Map(names.map((name) => [name, getOwn(before.overrides, name)]));
  const savedGroups = new Set(scales.map((scale) => scale.group));
  return (state) => {
    const since = new Set(
      Object.entries(state.scales).flatMap(([group, scale]) => (deepEqual(scale, getOwn(before.scales, group)) ? [] : [group])),
    );
    const steps = new Set([...since].flatMap((group) => getOwn(state.scales, group)?.tokens ?? []));
    return {
      overrides: Object.fromEntries(Object.entries(state.overrides).filter(([name, value]) => steps.has(name) || saved.get(name) !== value)),
      scales: Object.fromEntries(Object.entries(state.scales).filter(([group]) => since.has(group) || !savedGroups.has(group))),
    };
  };
}

/** What a save did: why it is reported as failed, or the edits it wrote and whether the theme's tokens now carry them. */
type Written = { readonly refused: string } | { readonly edits: ThemeEdits; readonly regenerated: boolean };

/**
 * Writes the theme edits in `before` into `theme`'s file, sorted again against the definition read from it, naming
 * each stage as it starts to `at`.
 */
async function writeEdits(api: ThemeApi, { name, chain: shown, selection }: TrialTheme, before: VarsState, at: (stage: Stage) => void): Promise<Written> {
  const title = called(name);
  const stored = await api.get(name);
  at('edit');
  if (!isKnown(name, stored.definition)) return { refused: `The ${name} theme has changed since this page loaded. Reload to edit against it.` };
  const chain = chainOf(stored.definition, (theme) => shown?.lookup(theme));
  const edits = editsIn(before, { chain, selection });
  const { definition } = edits;
  if (isEmpty(edits) || !definition) return { refused: `Nothing here has a place in ${title}.` };
  at('write');
  const result = await api.put(name, definition, stored.hash);
  if (result.status === 'conflict') return { refused: `The ${name} theme’s file changed on disk while saving. Nothing was written; reload to edit against it.` };
  if (result.status === 'invalid') return { refused: result.message };
  noteWritten(name, definition);
  if (result.regenerated) noteGenerated(name, definition);
  else if (result.problems.length > 0) {
    return { refused: `Saved to ${title}, but the tokens were not regenerated: ${result.problems.join('; ')}. The edits stay in the trial.` };
  }
  return { edits, regenerated: result.regenerated };
}

/**
 * Saves a trial's edits into the theme's definition file: each scale edit, and each token edited by hand, written where
 * the definition writes its value out or pinned over what it derives. An edit {@link editsIn} leaves out stays the
 * trial's own, as every edit does under a theme with no definition file, and `leftOut` says why.
 */
export function useThemeSave({ theme, themeApi, history, trialId = null }: ThemeSaveOptions): ThemeSave {
  const committed = history.committed();
  const sorted = useMemo(() => editsIn(committed, theme), [committed, theme]);
  const saves = useSaveRecords();
  const own = useId();
  const key = trialId === null ? `panel:${own}` : trialSaveKey(trialId);
  const read = useCallback(() => saves.read(key), [saves, key]);
  const record = useSyncExternalStore(saves.subscribe, read, read);
  // A panel outside any trial keeps its record only while it is mounted.
  useEffect(() => (trialId === null ? () => saves.drop(key) : undefined), [saves, trialId, key]);
  useNoteShownTheme(saves, key, theme);
  // A notice about another theme waits for the trial to show it again; one about other edits is over.
  const here = record !== undefined && !record.saving && isSameTheme(record.about, theme);
  const current = here && deepEqual(record.about.committed, committed);
  const stale = here && !current;
  useEffect(() => {
    if (stale) saves.drop(key);
  }, [saves, stale, key]);

  const save = async () => {
    if (saves.read(key)?.saving) return;
    const title = called(theme.name);
    const before = history.committed();
    if (isEmpty(editsIn(before, theme))) return;
    const attempt: SaveAttempt = { theme: theme.name, selection: theme.selection, committed: before };
    saves.start(key, attempt);
    const failed = (text: string) => saves.report(key, { outcome: 'error', text }, attempt);
    let stage: Stage = 'read';
    try {
      const written = await writeEdits(themeApi ?? httpThemeApi(), theme, before, (next) => {
        stage = next;
      });
      if ('refused' in written) {
        failed(written.refused);
        return;
      }
      const { edits, regenerated } = written;
      if (saves.read(key)?.about !== attempt) return;
      const now = saves.shownTheme(key);
      // Where the trial does not show what was generated, its overrides are all that shows the edits.
      const kept = !regenerated
        ? 'this theme’s tokens are not generated'
        : now && isSameTheme(attempt, now)
          ? null
          : 'it changed theme or globals before the save landed';
      if (kept === null) {
        stage = 'clear';
        history.settle(before, withoutSaved(edits, before));
      }
      const notice: Notice = {
        outcome: 'saved',
        text: `Saved to ${title}${edits.leftOut.length > 0 ? ', except the edits listed' : ''}.${kept === null ? '' : ` The edits stay in the trial, since ${kept}.`}`,
      };
      saves.report(key, notice, { ...attempt, committed: history.committed() });
    } catch (e) {
      failed(failure(stage, e, title));
    }
  };

  const unsavable = theme.chain === undefined && sorted.leftOut.length > 0;
  return {
    pending: !isEmpty(sorted),
    leftOut: sorted.leftOut,
    unsavable,
    saving: record?.saving ?? false,
    notice: current ? record.notice : null,
    save,
  };
}
