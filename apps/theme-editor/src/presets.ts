import { DEFAULT_CONSTRAINTS, type Anchor, type Constraints } from '@weasel-js/theme/engine';
import { readStored, writeSession } from '@weasel-js/editor';
import { readLocal, writeLocal } from '@weasel-js/storage';
import { type LabHistoryStore, localHistoryStore } from './historyStorage';
import { isFiniteNumber, isPlainObject } from '@weasel-js/registry';

export type SurfaceKey = 'dark' | 'light';

/** The surface each key stands for, which the palette is gated against and previewed on. */
export const SURFACES: Readonly<Record<SurfaceKey, string>> = { dark: '#181a1e', light: '#f5f5f6' };

/** Everything a preset restores, and everything one undo step covers. */
export interface LabState {
  readonly c: Constraints;
  readonly surfaceKey: SurfaceKey;
  readonly anchors: readonly Anchor[];
}

export interface Preset {
  readonly name: string;
  readonly state: LabState;
  /** Built-ins ship with the app and cannot be deleted. */
  readonly builtin?: boolean;
}

/** How many colors the lab generates: the count slider's range, and what a stored count is clamped into. */
export const COUNT_RANGE = { min: 5, max: 32 } as const;

/** The count a number typed or stored as one stands for: a whole number in {@link COUNT_RANGE}. */
export const countOf = (n: number): number => Math.min(COUNT_RANGE.max, Math.max(COUNT_RANGE.min, Math.round(n)));

export const INITIAL: LabState = { c: DEFAULT_CONSTRAINTS, surfaceKey: 'dark', anchors: [] };

const SHIPPED: readonly Pick<Preset, 'name' | 'state'>[] = [
  { name: 'Default', state: INITIAL },
  {
    name: 'Vivid, dark only',
    state: {
      ...INITIAL,
      c: { ...DEFAULT_CONSTRAINTS, chromaFraction: 1, lightnessPull: 0.25, minContrast: 4 },
    },
  },
  {
    name: 'Readable on both surfaces',
    state: {
      ...INITIAL,
      // Lower lightness and a distance floor against paper is what a set needs
      // to survive being drawn on white as well as on ink. Only the light surface
      // is gated, so these constants keep the dark one: presets.test.ts checks both.
      // At 0.62 and 0.85 the greens and teals fell under 3:1 on the light surface.
      c: {
        ...DEFAULT_CONSTRAINTS,
        lightnessTarget: 0.58,
        lightnessPull: 0.9,
        minContrast: 3,
        minSurfaceDistance: 0.3,
      },
      surfaceKey: 'light',
    },
  },
  {
    name: 'Eight, well separated',
    state: {
      ...INITIAL,
      c: { ...DEFAULT_CONSTRAINTS, count: 8, hueFloor: 1, minDistance: 0.3 },
    },
  },
];

/** The presets that ship with the app, each marked built-in by being listed here, so an entry `toSource` copies needs no flag. */
export const BUILTIN_PRESETS: readonly Preset[] = SHIPPED.map((p) => ({ ...p, builtin: true }));

const KEY = 'weasel.theme-editor.presets';
const LIVE_KEY = 'weasel.theme-editor.live';

/** The live state a stored one, as `JSON.parse` reads it, holds. Throws on a value that is not one. */
export function liveOf(stored: unknown): LabState {
  // A list is valid JSON too, and read as defaults it would be saved over rather than kept aside.
  if (!isPlainObject(stored)) throw new Error('not a palette lab state');
  return stateOf(stored);
}

/** Each stored constraint holding a value the generator reads, the default for the rest, and the count rounded into
 *  {@link COUNT_RANGE}. `NaN` is stored as `null`. */
function constraintsOf(stored: unknown): Constraints {
  const from = (typeof stored === 'object' && stored !== null ? stored : {}) as Record<string, unknown>;
  const out: Record<keyof Constraints, unknown> = { ...INITIAL.c };
  for (const key of Object.keys(INITIAL.c) as (keyof Constraints)[]) {
    if (!Object.hasOwn(from, key)) continue;
    const value = from[key];
    if (key === 'anchors') out[key] = anchorsOf(value);
    else if (key === 'count') out[key] = isFiniteNumber(value) ? countOf(value) : INITIAL.c.count;
    else if (key === 'order' ? value === 'hue' || value === 'farthest' : key === 'surface' ? typeof value === 'string' && HEX.test(value) : isFiniteNumber(value)) {
      out[key] = value;
    }
  }
  return out as unknown as Constraints;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Each stored anchor with a name, a finite hue, a lightness from 0 to 1, and a chroma that is absent or at least 0. */
function anchorsOf(stored: unknown): Anchor[] {
  if (!Array.isArray(stored)) return [];
  return stored.flatMap((a: unknown): Anchor[] => {
    if (typeof a !== 'object' || a === null) return [];
    const { name, hue, lightness, chroma } = a as Record<string, unknown>;
    if (typeof name !== 'string' || !isFiniteNumber(hue) || !isFiniteNumber(lightness) || lightness < 0 || lightness > 1) return [];
    if (chroma === undefined) return [{ name, hue, lightness }];
    return isFiniteNumber(chroma) && chroma >= 0 ? [{ name, hue, lightness, chroma }] : [];
  });
}

/** A stored state with every field filled from the current defaults rather than trusted: one stored before a
 *  constraint existed would leave that field undefined, and the generator would read NaN out of it. */
function stateOf(stored: unknown): LabState {
  const state = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<LabState>;
  return {
    c: constraintsOf(state.c),
    surfaceKey: state.surfaceKey === 'light' ? 'light' : 'dark',
    anchors: anchorsOf(state.anchors),
  };
}

/**
 * The state last on screen, restored on load, or null for none. One that cannot be read is kept aside
 * (`readStored`), since the next edit saves over it.
 *
 * Separate from presets on purpose: a preset is something you named, this is
 * whatever you were in the middle of. Without it every dev-server reload — and
 * every HMR bounce while someone edits the app — silently discards an
 * exploration that took real work to reach.
 */
export const loadLive = (): LabState | null => readStored<LabState | null>(LIVE_KEY, liveOf, () => null);

// Not starting with LIVE_KEY: reading or writing the live state lists and parses every key that does.
const LIVE_HISTORY_KEY = 'weasel.theme-editor.palette-history';
const liveHistoryStore = localHistoryStore<LabState>(LIVE_HISTORY_KEY);
const LEGACY_HISTORY_KEY = `${LIVE_KEY}.history`;
const legacyHistoryStore = localHistoryStore<LabState>(LEGACY_HISTORY_KEY);

/**
 * Where the palette lab keeps its undo history, beside the state it ends on.
 *
 * A history kept under LIVE_KEY before moves out from under it. While the browser refuses the move, the legacy key
 * stays the history's home for saves as well as loads, so a save replaces its own space there rather than failing
 * under the new key, and the legacy copy is dropped only once a write to the new key has been taken.
 */
export const liveHistory: LabHistoryStore<LabState> = {
  ...liveHistoryStore,
  load: () => {
    const legacy = readLocal(LEGACY_HISTORY_KEY);
    if (legacy === undefined) return liveHistoryStore.load();
    if (readLocal(LIVE_HISTORY_KEY) === undefined && !writeLocal(LIVE_HISTORY_KEY, legacy)) return legacyHistoryStore.load();
    writeLocal(LEGACY_HISTORY_KEY, undefined);
    return liveHistoryStore.load();
  },
  save: (saved) => {
    if (readLocal(LEGACY_HISTORY_KEY) === undefined) return liveHistoryStore.save(saved);
    if (writeLocal(LIVE_HISTORY_KEY, saved)) {
      writeLocal(LEGACY_HISTORY_KEY, undefined);
      return;
    }
    // An older history left under the new key would be loaded ahead of this one.
    writeLocal(LIVE_HISTORY_KEY, undefined);
    legacyHistoryStore.save(saved);
  },
  read: stateOf,
};

/** Store the lab's state; resolves whether the browser took it, which a private window or a full quota refuses, as it
 *  refuses to write over a state `loadLive` could not read until that one is kept aside. */
export const persistLive = (state: LabState): Promise<boolean> => writeSession([LIVE_KEY, state]);

/** The presets a stored list, as `JSON.parse` reads it, holds, dropping entries that are not presets and, as saving
 *  does, one named like a built-in or by a later entry. Throws on a value that is not a list. */
export function savedOf(stored: unknown): Preset[] {
  if (!Array.isArray(stored)) throw new Error('not a list of palette presets');
  const builtin = new Set(BUILTIN_PRESETS.map((p) => p.name));
  const presets = stored.filter((p): p is Preset => typeof p === 'object' && p !== null && typeof (p as Preset).name === 'string');
  return presets
    .filter((p, i) => !builtin.has(p.name) && !presets.slice(i + 1).some((later) => later.name === p.name))
    .map((p) => ({ name: p.name, state: stateOf(p.state) }));
}

/** The saved presets, or none. A list that cannot be read is kept aside, as {@link loadLive} keeps a state. */
export const loadSaved = (): Preset[] => readStored(KEY, savedOf, () => []);

/** What gets stored of a set of presets — built-ins are the app's, not yours. */
export const storedPresets = (presets: readonly Preset[]): Preset[] => presets.filter((p) => !p.builtin);

/** Store `presets`; resolves whether the browser took them, under the same refusals as {@link persistLive}. */
export const persist = (presets: readonly Preset[]): Promise<boolean> => writeSession([KEY, storedPresets(presets)]);

/** A preset as the TS literal that, added to the shipped list, makes it a built-in. */
export function toSource(preset: Preset): string {
  return `{\n  name: ${JSON.stringify(preset.name)},\n  state: ${JSON.stringify(preset.state, null, 2)
    .split('\n')
    .join('\n  ')},\n},`;
}
