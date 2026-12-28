import { isPlainObject } from '@weasel-js/core';
import type { IconSpec } from '@weasel-js/icons';
import type { LabMode } from '@weasel-js/labkit';
import { type ConfigSchema, f } from '@weasel-js/labkit/config';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { StoryGlobals } from '../protocol/messages';
import { FORGE_KEYS, GLOBALS_KEY, isForgePath } from '../story/forgeKeys';

export { GLOBALS_KEY, isForgePath, PLAYHEAD_KEY } from '../story/forgeKeys';

/** One value a global offers. */
export interface GlobalOption {
  value: string;
  label: string;
  /** Drawn before `label`. */
  icon?: IconSpec;
  /** Shown but not choosable. A lab value it names falls back as one `shows` hides does. */
  disabled?: boolean;
  /** Why it is disabled, read in its place in the list. */
  disabledReason?: string;
  /** What choosing it does, read under `label` in the list. */
  description?: string;
}

/** One global the workshop's toolbar sets for every story, and a trial may pin for its own. */
export interface GlobalDeclaration {
  label: string;
  options: readonly GlobalOption[];
  default: string;
  /** Another global's key: the toolbar shows this one in a popover beside that one rather than in the bar itself. */
  under?: string;
  /** The subpanel of a trial's Globals its pin sits in, shared by every declaration naming the same one. Default none. */
  section?: string;
  /** The glyph on the button opening the globals declared `under` this one. Default `core:tune`. */
  icon?: IconSpec;
  /**
   * Whether the toolbar offers `value` given the lab's other values; every option shows when absent. `globals` holds
   * the values after every fallback, earlier declarations' first (`labGlobals`), with each `App` resolved to the mode
   * the chrome shows.
   */
  shows?: (value: string, globals: StoryGlobals) => boolean;
  /**
   * What this global reads from the lab's own chrome. Given, the lab's value may be `App` (`FOLLOW_APP`), offered
   * first, and while it is the global follows that chrome control, as the header's mode switch sets it. A trial's
   * pin follows the lab or names a value; it cannot follow the app on its own.
   */
  follows?: (chrome: LabChrome) => string;
  /**
   * The value opposite `value`, for the global a lens's opposite-mode comparison flips (`ShellConfig.loupe`'s
   * `modeGlobal`); undefined when it has none. `App` and `auto` are resolved to the mode they show before this is
   * asked. Absent, the lens swaps `light` and `dark`.
   */
  opposite?: (value: string, globals: StoryGlobals) => string | undefined;
}

/** The lab chrome's own settings a global can follow. */
export interface LabChrome {
  mode: LabMode;
}

/** The shell config's `globals`: each declaration by the key stories read it under. */
export type GlobalDeclarations = Readonly<Record<string, GlobalDeclaration>>;

/** A pin's value when the trial follows the lab. */
export const FOLLOW_LAB = 'lab';
/** A lab value, for a declaration that `follows` the app, meaning whatever the app's chrome is set to. */
export const FOLLOW_APP = 'app';

const APP_OPTION = { value: FOLLOW_APP, label: 'App' } as const;

const isRecord = isPlainObject;

export function withStoryGlobals(globals: StoryGlobals, declared: StoryGlobals | undefined): StoryGlobals {
  return declared && Object.keys(declared).length > 0 ? { ...globals, ...declared } : globals;
}

/** The options the toolbar offers for `declaration` at `globals`. */
export function shownOptions(declaration: GlobalDeclaration, globals: StoryGlobals): GlobalDeclaration['options'] {
  const { shows } = declaration;
  return shows ? declaration.options.filter((option) => shows(option.value, globals)) : declaration.options;
}

/** The options the lab's own control offers: `shownOptions`, after `App` where the declaration follows the app. */
export function labOptions(declaration: GlobalDeclaration, globals: StoryGlobals): GlobalDeclaration['options'] {
  const shown = shownOptions(declaration, globals);
  return declaration.follows ? [APP_OPTION, ...shown] : shown;
}

/** `values` with each `App` replaced by what its declaration reads from `chrome`; `values` itself when none is. */
export function followApp(declarations: GlobalDeclarations, values: StoryGlobals, chrome: LabChrome): StoryGlobals {
  const followed = Object.entries(declarations).flatMap(([key, { follows }]) =>
    follows && getOwn(values, key) === FOLLOW_APP ? [[key, follows(chrome)] as const] : [],
  );
  return followed.length === 0 ? values : { ...values, ...Object.fromEntries(followed) };
}

/**
 * The lab's values from what was stored: declared keys only. A value no option offers falls back to the default, and
 * one its declaration's `shows` hides or its option disables falls back to the shown, enabled option nearest it in
 * `options`, the earlier on a tie; with none, to `App` where the declaration follows the app, or the nearest enabled option
 * even if hidden. Declarations resolve in
 * order, each `shows` asked with the values resolved so far, and again until none moves, so a value that falls back is
 * what every later `shows` sees, as the toolbar and menu do. Where the `shows` never settle that way, the values go on
 * from where they stand, each moved only while its own option is hidden or disabled. `shows` is asked with each `App`
 * resolved against `chrome`; without `chrome` it sees `App` itself.
 */
export function labGlobals(declarations: GlobalDeclarations, stored: unknown, chrome?: LabChrome): StoryGlobals {
  const from = isRecord(stored) ? stored : {};
  const entries = Object.entries(declarations);
  const offered: StoryGlobals = Object.fromEntries(
    entries.map(([key, declaration]) => {
      const value = getOwn(from, key);
      const known =
        declaration.options.some((option) => option.value === value) || (declaration.follows && value === FOLLOW_APP);
      return [key, known ? value : declaration.default];
    }),
  );
  const values: Record<string, unknown> = { ...offered };
  // Each pass settles from the offered values, which brings a stored choice back once it shows again; a repeated state ends a
  // cycle of `shows` that never settles.
  const pass = (from: (key: string) => unknown): boolean => {
    let moved = false;
    for (const [key, declaration] of entries) {
      const asked = chrome ? followApp(declarations, values, chrome) : values;
      const next = settledValue(declaration, from(key), asked);
      if (next !== getOwn(values, key)) {
        setOwn(values, key, next);
        moved = true;
      }
    }
    return moved;
  };
  const settle = (from: (key: string) => unknown): boolean => {
    const seen = new Set<string>();
    while (true) {
      const state = JSON.stringify(entries.map(([key]) => getOwn(values, key)));
      if (seen.has(state)) return false;
      seen.add(state);
      if (!pass(from)) return true;
    }
  };
  // On a cycle, continue from the held values, moving only options that are hidden or disabled.
  if (!settle((key) => getOwn(offered, key))) settle((key) => getOwn(values, key));
  return values;
}

/** Whether `declaration` has an option for `value` that can be chosen: one that exists and is not disabled. */
function isEnabledOption(declaration: GlobalDeclaration, value: unknown): boolean {
  return declaration.options.some((option) => option.value === value && !option.disabled);
}

/** What `declaration` holds at `asked` for the offered `value`: it, or the nearest option shown and enabled. */
function settledValue(declaration: GlobalDeclaration, value: unknown, asked: StoryGlobals): unknown {
  if (value === FOLLOW_APP && declaration.follows) return value;
  const shown = shownOptions(declaration, asked).filter((option) => !option.disabled);
  if (shown.length === 0 && declaration.follows) return FOLLOW_APP;
  const choices = shown.length > 0 ? shown : declaration.options.filter((option) => !option.disabled);
  if (choices.length === 0 || choices.some((option) => option.value === value)) return value;
  const at = (v: unknown) => declaration.options.findIndex((option) => option.value === v);
  const from = at(value);
  return choices.reduce((best, option) => (Math.abs(at(option.value) - from) < Math.abs(at(best.value) - from) ? option : best))
    .value;
}

/**
 * The lab's values, overridden by the pins in a trial's config that do not follow the lab. Given `declarations`, a pin
 * whose value no enabled option of its declaration offers follows the lab, as a stored lab value such an option does
 * not offer falls back. `shows` is not asked: a pin may name any option, whatever the toolbar shows.
 */
export function effectiveGlobals(lab: StoryGlobals, pins: unknown, declarations?: GlobalDeclarations): StoryGlobals {
  if (!isRecord(pins)) return lab;
  const offered = (key: string, value: unknown) => {
    if (declarations === undefined) return true;
    const declaration = getOwn(declarations, key);
    return declaration !== undefined && isEnabledOption(declaration, value);
  };
  const pinned = Object.entries(pins).filter(
    ([key, value]) => Object.hasOwn(lab, key) && value !== FOLLOW_LAB && offered(key, value),
  );
  return pinned.length === 0 ? lab : { ...lab, ...Object.fromEntries(pinned) };
}

/**
 * The config a story receives: the trial's, without the keys forge owns. Returns `previous` when every other entry is
 * the same, so a change to a pin or the playhead alone is not a change to the story's config.
 */
export function storyConfig(config: unknown, previous?: unknown): unknown {
  if (!isRecord(config)) return config;
  // A config holding no forge key is the story's as it is, but is still compared: removing the last pin leaves the
  // same story entries in a new object.
  const rest = Object.keys(config).some((key) => FORGE_KEYS.has(key))
    ? Object.fromEntries(Object.entries(config).filter(([key]) => !FORGE_KEYS.has(key)))
    : config;
  if (isRecord(previous) && previous !== rest) {
    const keys = Object.keys(rest);
    const same = (key: string) => Object.hasOwn(previous, key) && Object.is(getOwn(rest, key), getOwn(previous, key));
    if (keys.length === Object.keys(previous).length && keys.every(same)) return previous;
  }
  return rest;
}

/**
 * Writes a story's `setConfig(path, value)` onto a trial whose config is `config`, through `write`. The keys forge owns
 * belong to the trial: a write under one is dropped, and a write to the empty path, which replaces the whole config,
 * keeps the ones the trial holds over whatever the story's object carries, in one write so undo stays one step.
 */
export function writeStoryConfig(config: unknown, write: (path: string, value: unknown) => void, path: string, value: unknown): void {
  if (isForgePath(path)) return;
  if (path !== '' || !isRecord(value)) return write(path, value);
  const held = isRecord(config) ? Object.entries(config).filter(([key]) => FORGE_KEYS.has(key)) : [];
  write(path, { ...(storyConfig(value) as Record<string, unknown>), ...Object.fromEntries(held) });
}

const PIN_ROWS = { layout: 'inline', pack: 'pairs' } as const;

/**
 * `schema` with a `$globals` group appended: one leaf per declaration, following the lab until pinned. What it is drawn
 * over, what it admits, and its own starting config are kept.
 */
export function withGlobals(schema: ConfigSchema<unknown>, declarations: GlobalDeclarations): ConfigSchema<unknown> {
  const entries = Object.entries(declarations);
  if (entries.length === 0) return schema;
  const leaves = Object.fromEntries(
    entries.map(([key, { label, options, section }]) => {
      const leaf = f.enum(FOLLOW_LAB, [{ value: FOLLOW_LAB, label: 'Lab' }, ...options]).label(label);
      return [key, section === undefined ? leaf : leaf.section(section, PIN_ROWS)];
    }),
  );
  // An empty group name contributes rows without a heading of its own, under the section's.
  const group = f.group(leaves).label('').section('Globals', { ...PIN_ROWS, className: 'fg-globals-pins' });
  const pins = f.schema({ [GLOBALS_KEY]: group });
  return {
    nodes: { ...schema.nodes, ...pins.nodes },
    defaults: () => {
      const config = schema.defaults();
      return isRecord(config) ? { ...config, ...pins.defaults() } : config;
    },
    ...(schema.over === undefined ? {} : { over: schema.over }),
    ...(schema.admitted === undefined ? {} : { admitted: schema.admitted }),
  };
}
