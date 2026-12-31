// WeaselDraw's per-user preferences: the schema, and the store over
// localStorage that holds them, one record per leaf.

import { toolOptionsPrefs, type OptionedTool } from '@weasel-js/routing';
import { PEN_TOOL_OPTIONS, PENCIL_TOOL_OPTIONS } from '@weasel-js/path-tools';
import { STICKY_TOOL_OPTIONS, TEXT_TOOL_OPTIONS } from '@weasel-js/text-tools';
import { SAND_TOOL_OPTIONS, KNEAD_TOOL_OPTIONS } from '@weasel-js/path-tools';
import { INITIAL_FILL, INITIAL_STROKE } from './newShapePaint';
import {
  openPrefsSync,
  pref,
  type PrefBase,
  type PrefEnumControl,
  type PrefGroup,
  type PrefGroupPath,
  type PrefPath,
  type PrefsStore,
  type PrefValidator,
  type PrefValueAt,
  prefHoldsValue,
  prefLeaves,
} from '@weasel-js/prefs';
import { usePref as usePrefOf, usePrefGroup as usePrefGroupOf } from '@weasel-js/prefs/react';
import { pageLocalStorage } from '@weasel-js/react';
import { localStorageAdapter, type SyncStorageAdapter } from '@weasel-js/storage';
import type { ColorModePreference } from '@weasel-js/theme';
import type { ToolbarLayout } from '@weasel-js/ui/components/ToolbarDock';
import type { RecordingProfile } from '@weasel-js/replay';
import type { AfterPlay } from './recording/baseline';
import type { RegistryEnumFilter } from './registry/types';
import {
  dropPathToolsChrome, dropSymmetrySwitch, fillRuleToToolOptions, gridToGroup, panelsToSurfaces, featureSettingsToGroups, pathAidsToGroup, renamePathAids, renamePathTools,
} from './surfaces/prefsMigration';
import { pageGridSchema } from '@weasel-js/editor';
import { rulersSchema } from '@weasel-js/guides';
import { loupePrefsSchema } from '@weasel-js/hud/react';
import { pathEditAidsSchema } from '@weasel-js/path-tools';
import { symmetrySchema } from '@weasel-js/symmetry';
import { isPlainObject } from '@weasel-js/registry';
import type { SurfacesValue } from './surfaces/types';
import {
  ELLIPSE_TOOL_OPTIONS, LASSO_TOOL_OPTIONS, LINE_TOOL_OPTIONS, POLYGON_TOOL_OPTIONS, RECT_TOOL_OPTIONS, STAR_TOOL_OPTIONS,
} from '@weasel-js/editing';

// ──────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────

/** Enum whose options come from a runtime registry — `tools.lastTool` picks
 *  from whichever tools the app registered. `source` keys into the modal's
 *  `registryEnumSources`; the value is a string at rest. */
export interface WeaselDrawPrefRegistryEnum extends PrefBase<'registry-enum', string> {
  source: string;
  control?: PrefEnumControl;
  filter?: RegistryEnumFilter;
}

/** A value other code owns and the form only displays or hands to a bespoke
 *  editor (`ui.surfaces`). Unlike the built-in `object`, it has no `children`. */
export type WeaselDrawPrefData<T = unknown> = PrefBase<'data', T>;

/** Every draw tool with options, as its prefs keep them: each tool's own under its id, and the shared ones once. */
export const DRAW_OPTIONED_TOOLS: readonly OptionedTool[] = [
  { id: 'rect', options: RECT_TOOL_OPTIONS },
  { id: 'ellipse', options: ELLIPSE_TOOL_OPTIONS },
  { id: 'line', options: LINE_TOOL_OPTIONS },
  { id: 'polygon', options: POLYGON_TOOL_OPTIONS },
  { id: 'star', options: STAR_TOOL_OPTIONS },
  { id: 'pencil', options: PENCIL_TOOL_OPTIONS },
  { id: 'pen', options: PEN_TOOL_OPTIONS },
  { id: 'text', options: TEXT_TOOL_OPTIONS },
  { id: 'sticky', options: STICKY_TOOL_OPTIONS },
  { id: 'knead', options: KNEAD_TOOL_OPTIONS },
  { id: 'sand', options: SAND_TOOL_OPTIONS },
  { id: 'lasso', options: LASSO_TOOL_OPTIONS },
];

const TOOL_OPTION_PREFS = toolOptionsPrefs(DRAW_OPTIONED_TOOLS, { base: 'tools', shared: { fill: INITIAL_FILL, stroke: INITIAL_STROKE } });

/** Each owner of a tool option draw keeps, every optioned tool and the shared group, with the keys it holds. */
export const DRAW_TOOL_OPTION_KEYS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  Object.entries(TOOL_OPTION_PREFS.children).map(([owner, node]) => [owner, new Set('children' in node ? Object.keys(node.children) : [])]),
);

// Declared apart: inline, the schema's open `kind: string` leaf widens the literal
// `kind` (dropping the path from `DrawPrefPath`) and rejects `source`.
const SURFACES_PREF = {
  kind: 'data',
  name: 'Toolbars, panels, and menus',
  description: 'Where each one is shown, and whether its panel is hidden or collapsed.',
  block: true,
  default: {} as SurfacesValue,
} as const satisfies WeaselDrawPrefData;

const TOOLBARS_PREF = {
  kind: 'data',
  name: 'Toolbar layout',
  description: 'Which row each toolbar sits in, at which end, and in what order, or where it floats.',
  default: { docks: {}, floating: {} } as ToolbarLayout,
} as const satisfies WeaselDrawPrefData;

const LAST_TOOL = {
  kind: 'registry-enum',
  source: 'tools',
  name: 'Last used tool',
  description: 'Restored on app start.',
  default: 'select' as string,
} as const satisfies WeaselDrawPrefRegistryEnum;

// ──────────────────────────────────────────────────────────────────────────
// Registry — single source of truth for available prefs + their defaults.
// `satisfies PrefGroup` keeps the inferred shape narrow (literal `kind`
// discriminants and literal `default` types) while still type-checking the
// tree shape.
// ──────────────────────────────────────────────────────────────────────────

export const PREFS = {
  name: 'WeaselDraw preferences',
  description: 'User-customizable settings persisted across sessions.',
  children: {
    ui: {
      name: 'Interface',
      description: 'Layout and chrome.',
      children: {
        rightSidebarWidth: {
          kind: 'number',
          name: 'Right sidebar width',
          description: 'Width of the properties sidebar (pixels).',
          default: 260,
          min: 200,
          max: 600,
        },
        surfaces: SURFACES_PREF,
        toolbars: TOOLBARS_PREF,
        colorMode: pref.enum<ColorModePreference>('Color mode', 'auto', [
          { value: 'auto', label: 'Auto (follow the system)' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ], { description: 'Light or dark chrome, or whichever the system is set to.' }),
        showAnnotations: {
          kind: 'boolean',
          name: 'Show annotations in Layers',
          description: 'List the layers that are not printed — measurements, and anything else drawn as an aid — and their items in the Layers panel. The canvas draws them either way, and export leaves them out.',
          default: false,
        },
      },
    },
    view: {
      name: 'View',
      description: 'The canvas: grid, snapping, symmetry, and path editing aids.',
      children: {
        grid: pageGridSchema,
        rulers: rulersSchema,
        snapping: {
          kind: 'boolean',
          name: 'Snapping',
          description: 'Snap gestures to the grid, guides, other shapes and their anchors. Off, the pen and every other gesture place points where you put them. Hold Ctrl to suspend it for one drag.',
          default: true,
        },
        boundToContent: {
          kind: 'boolean',
          name: 'Bound view to content',
          description: 'Pan no further than the drawing and its pages, plus a margin. Dragging something to the edge of the canvas scrolls the view to make room for it.',
          default: true,
        },
        symmetry: symmetrySchema,
        spacingHints: {
          kind: 'boolean',
          name: 'Spacing hints',
          description: 'While moving, snap to gaps that match the spacing between other shapes and mark them. Hold Alt (Option on a Mac) over a shape to measure its distance from the selection.',
          default: true,
        },
        pathEditing: pathEditAidsSchema,
      },
    },
    text: {
      name: 'Text',
      description: 'How type is rendered.',
      children: {
        machineFontOutlines: {
          kind: 'boolean',
          name: 'Sharp text from installed fonts',
          description:
            'Read the outlines of your installed fonts so large text is drawn as exact geometry instead of a distance field sampled from a 48px raster — which ripples visibly once you zoom in. Needs your permission to list local fonts, and only Chromium-based browsers offer it; without it, large text keeps rendering the way it does today. The bundled default face is already sharp either way.',
          default: false,
        },
      },
    },
    modes: {
      name: 'Modes',
      description: 'Path edit, text edit, and the other modes you work inside.',
      children: {
        undo: pref.enum('Undo inside a mode', 'mode', [
          { value: 'mode', label: "The mode's own edits" },
          { value: 'document', label: "The document's history" },
        ], {
          description: "What Undo takes back while a mode such as path edit is open. The mode's own edits: Undo stops where the mode began, and leaving the mode puts its edits in the document's history as one step. The document's history: every edit is its own step there, and Undo can go on past where the mode began.",
        }),
      },
    },
    loupe: loupePrefsSchema,
    recording: {
      name: 'Input recording',
      description: 'The recorder behind Record and Play in the command bar.',
      children: {
        profile: pref.enum<RecordingProfile>('Pointer movement kept', 'gesture-only', [
          { value: 'gesture-only', label: 'During a gesture' },
          { value: 'full', label: 'All of it' },
          { value: 'events-only', label: 'None' },
        ], {
          description: 'Which plain pointer moves a recording keeps. Button presses and releases are always kept, '
            + 'one made mid-drag included, and so is the wheel. Keys are kept when they act on the canvas or the app, not '
            + 'when typed into a field.',
        }),
        afterPlay: pref.enum<AfterPlay>('When a replay ends', 'restore', [
          { value: 'restore', label: 'Put my drawing back' },
          { value: 'keep', label: "Keep the replay's drawing" },
        ], {
          description: "Play replaces the drawing with the one the recording began from. Put my drawing back restores the drawing, its undo history, the guides, the view, the mode, the tool, and the selection from before Play once the replay ends or is stopped.",
        }),
      },
    },
    tools: {
      name: 'Tools',
      description: 'Tool memory and per-tool settings.',
      children: {
        lastTool: LAST_TOOL,
        ...TOOL_OPTION_PREFS.children,
      },
    },
  },
} satisfies PrefGroup;

// ──────────────────────────────────────────────────────────────────────────
// Store
// ──────────────────────────────────────────────────────────────────────────

/** Every pref is one localStorage record under this prefix. Not a prefix of
 *  `LEGACY_PREFS_KEY`, so the old blob never loads as a record. */
export const PREFS_PREFIX = 'weaseldraw.prefs/';

/** Where prefs lived before the store: one JSON blob of the whole tree. */
export const LEGACY_PREFS_KEY = 'weaseldraw.prefs.v2';

export type DrawPrefPath = PrefPath<typeof PREFS>;
export type DrawPrefValue<P extends DrawPrefPath> = PrefValueAt<typeof PREFS, P>;

const shapeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

const VALIDATORS: Record<string, PrefValidator> = {
  'registry-enum': (v) => (typeof v === 'string' ? v : undefined),
  // The code that owns a `data` value reads it unchecked, so a stored value
  // must at least be the kind of thing its default is.
  data: (v, leaf) => (shapeOf(v) === shapeOf(leaf.default) ? v : undefined),
};

/** `MIGRATIONS[i]` takes stored records from version `i` to `i + 1`. */
const MIGRATIONS = [panelsToSurfaces, dropPathToolsChrome, pathAidsToGroup, fillRuleToToolOptions, renamePathAids, renamePathTools, gridToGroup, featureSettingsToGroups, dropSymmetrySwitch];

/** The app's prefs over `storage`. Tests pass a memory adapter. */
export function openDrawPrefs(storage: SyncStorageAdapter): PrefsStore<typeof PREFS> {
  return openPrefsSync(PREFS, { storage, prefix: PREFS_PREFIX, validators: VALIDATORS, migrations: MIGRATIONS });
}

let store: PrefsStore<typeof PREFS> | null = null;

/** The app's prefs, opened on first use so a test's storage shim is in place
 *  before anything reads `localStorage`. */
export function drawPrefs(): PrefsStore<typeof PREFS> {
  return (store ??= openDrawPrefs(localStorageAdapter));
}

/** The preference groups that change what a gesture or a key does on the canvas: a recording carries their values,
 *  and a replay runs under them. */
const REPLAY_PREF_GROUPS = [
  'view.snapping', 'view.grid', 'view.spacingHints', 'view.rulers', 'view.boundToContent', 'view.symmetry',
  'view.pathEditing', 'modes.undo',
];

/** Every value-holding leaf under {@link REPLAY_PREF_GROUPS}, by path. */
export const REPLAY_PREF_PATHS: readonly DrawPrefPath[] = [...prefLeaves(PREFS)]
  .filter(([path, leaf]) => prefHoldsValue(leaf) && REPLAY_PREF_GROUPS.some((g) => path === g || path.startsWith(`${g}.`)))
  .map(([path]) => path as DrawPrefPath);

/** The values of {@link REPLAY_PREF_PATHS} now, by path. */
export function drawReplayPrefsNow(prefs = drawPrefs()): Record<string, unknown> {
  return Object.fromEntries(REPLAY_PREF_PATHS.map((path) => [path, prefs.get(path)]));
}

/** Read `values` at {@link REPLAY_PREF_PATHS}, and keep every preference write in memory, until the returned release
 *  runs: a toggle inside a replay never reaches the user's own. A path not among them is left out. */
export function holdDrawReplayPrefs(values: Readonly<Record<string, unknown>>, prefs = drawPrefs()): () => void {
  const held = Object.fromEntries(REPLAY_PREF_PATHS.filter((path) => Object.hasOwn(values, path)).map((path) => [path, values[path]]));
  return prefs.hold(held);
}

/** Fold the pre-store blob into the store once, and delete it once the new
 *  records are on disk. A leaf the store already holds wins. A store that
 *  cannot persist, or a blob of another version, leaves the blob alone; one
 *  still waiting on its first read imports when that read lands. `storage` defaults to the page's, as it is then. */
export function importLegacyPrefs(
  target: PrefsStore<typeof PREFS>,
  storage?: Pick<Storage, 'getItem' | 'removeItem'>,
): void {
  // The page's storage is looked up when the fold runs: it may be away now and back by the store's first read.
  whenWritable(target, () => {
    const from = storage ?? pageLocalStorage();
    if (from) foldLegacyPrefs(target, from);
  });
}

/** Run `fold` once `target` can persist: now, or when a first read that
 *  failed lands. Never, for a store that stays read-only. */
export function whenWritable(target: PrefsStore<typeof PREFS>, fold: () => void): void {
  if (target.writable) return fold();
  void target.whenRead().then(() => {
    if (target.writable) fold();
  });
}

/** Run `remove`, which deletes a legacy copy, once everything `target` has
 *  queued is in storage. A write that does not land leaves the copy for the
 *  next open to import again. */
export function removeOnceStored(target: PrefsStore<typeof PREFS>, remove: () => void): void {
  void target.flush().then((landed) => {
    if (!landed) return;
    try {
      remove();
    } catch {
      /* storage gone: the next open imports it again, and every leaf is already set */
    }
  });
}

function foldLegacyPrefs(
  target: PrefsStore<typeof PREFS>,
  storage: Pick<Storage, 'getItem' | 'removeItem'>,
): void {
  let raw: string | null;
  try {
    raw = storage.getItem(LEGACY_PREFS_KEY);
  } catch {
    return;
  }
  if (raw === null) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (parsed !== undefined && (parsed as { version?: unknown } | null)?.version !== 2) return;
  // The blob predates every migration: it is read as records at every path it holds a value at, so each migration
  // finds whichever it moves, and the leaves the schema has now are taken from what they leave.
  const records = new Map<string, unknown>();
  const collect = (value: unknown, at: string): void => {
    if (at !== '') records.set(at, value);
    if (isPlainObject(value)) for (const [key, held] of Object.entries(value)) collect(held, at === '' ? key : `${at}.${key}`);
  };
  collect(parsed, '');
  for (const migrate of MIGRATIONS) migrate(records);
  for (const [path, leaf] of prefLeaves(PREFS)) {
    if (!prefHoldsValue(leaf) || !records.has(path) || target.isSet(path as DrawPrefPath)) continue;
    target.set(path as DrawPrefPath, records.get(path) as never);
  }
  removeOnceStored(target, () => storage.removeItem(LEGACY_PREFS_KEY));
}

/** One leaf of the app's prefs, as React state. */
export function usePref<P extends DrawPrefPath>(path: P) {
  return usePrefOf(drawPrefs(), path);
}

/** One group of the app's prefs, as React state. */
export function usePrefGroup<P extends PrefGroupPath<typeof PREFS>>(path: P) {
  return usePrefGroupOf(drawPrefs(), path);
}
