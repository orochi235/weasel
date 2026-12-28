import { type AxisChoice, type AxisDefs, THEME_SOURCES, type ThemeDefinition } from '@weasel-js/theme';
import { createEmitter, deepEqual, getOwn } from '@weasel-js/registry';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { StoryGlobals } from '../../protocol/messages';
import { useTrialSelection } from './useTrialSelection';

/** The theme a trial shows when the shell config names none, and the one whose tokens the panel lists. */
export const DEFAULT_THEME = 'weasel';
export const TOKEN_PREFIX = '--wzl-';
const NO_AXES: AxisDefs = {};

/** The definition file a save of `theme` writes. */
export const fileOf = (theme: string): string => `themes/${theme}.json`;

/**
 * The definition of each theme this page last wrote. A save whose tokens were not regenerated leaves `THEME_SOURCES`
 * behind the file, so the file holding what this page wrote does not mean someone else changed it.
 */
const written = new Map<string, ThemeDefinition>();

/**
 * Whether `definition`, read from `theme`'s file, is the one its trials show or the one this page last wrote. An
 * earlier one, put back by something else, would lose what was saved since.
 */
export function isKnown(theme: string, definition: ThemeDefinition): boolean {
  const last = written.get(theme);
  return deepEqual(definition, shownDefinition(theme)) || (last !== undefined && deepEqual(definition, last));
}

export function noteWritten(theme: string, definition: ThemeDefinition): void {
  written.set(theme, definition);
}

/** The last definition of each theme this page wrote and the tokens were regenerated from, which trials now show. */
const generated = new Map<string, ThemeDefinition>();
/** Tells every mounted panel that `generated` changed, so a save landing from another trial reaches the focused one. */
const generatedChanged = createEmitter();

/** The definition of `theme` its trials show: the one this page last regenerated tokens from, or the one it was built from. */
export const shownDefinition = (theme: string): ThemeDefinition | undefined => generated.get(theme) ?? getOwn(THEME_SOURCES, theme);

export function noteGenerated(theme: string, definition: ThemeDefinition): void {
  generated.set(theme, definition);
  generatedChanged.emit();
}

/** Drops what this page wrote, as reloading it does. */
export function forgetWritten(): void {
  written.clear();
  generated.clear();
}

/** The theme a trial shows, and the axis values it shows it at. */
export interface TrialTheme {
  readonly name: string;
  /** Undefined for a theme with no definition file, which nothing can be saved into. */
  readonly definition: ThemeDefinition | undefined;
  readonly selection: AxisChoice;
}

/** The theme `name` as a trial rendering under `globals` shows it. */
export function useTrialTheme(name: string, globals: StoryGlobals): TrialTheme {
  const read = useCallback(() => shownDefinition(name), [name]);
  const definition = useSyncExternalStore(generatedChanged.subscribe, read, read);
  const selection = useTrialSelection(definition?.axes ?? NO_AXES, globals);
  return useMemo(() => ({ name, definition, selection }), [name, definition, selection]);
}
