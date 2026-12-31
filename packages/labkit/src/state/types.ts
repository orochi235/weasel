import type { History } from '@weasel-js/history';
import type { ColorModePreference } from '@weasel-js/theme';
import type { ClockPosition } from '../clock/trialClock';
import type { AnswerSource } from '../config/asker';
import type { Auto } from '../config/auto';
import type { ConfigPath, ResolvedConfig, ValueAtPath } from '../config/types';
import type { InstrumentList } from '../instrument/types';
import type { SavedTrialUndo } from './savedUndo';
import type { UndockedPanels } from './undock';
/** The trial a per-trial call is coming from. `id` is the id `useTileId`
 *  scopes a surface tile under. */
export interface TrialInfo<TV = unknown> {
  id: string;
  /** Stands for this mounting of the trial: the same object in every `render` and `annotations.targets` call made
   *  for it until it unmounts. `id` is the stored trial's, which two labs open on one stored lab share, so whatever an
   *  instrument holds for what is on screen, such as an element's ref, is keyed by this (`perTrial`). */
  mount: object;
  /** The trial's view, in whatever shape the instrument keeps it. */
  view: TV;
}

/** One trial as the store holds it: which instrument it runs, that
 *  instrument's config and state, the camera, and the undo history. */
export interface TrialRecord<TS = unknown, TC = unknown, TV = unknown> {
  id: string;
  instrumentName: string;
  config: TC;
  state: TS;
  /** The trial's camera, in the shape the instrument's camera keeps it — a 2D
   *  `ViewTransform2D`, or an orbit's `Camera3d`. Persisted, copied by Clone and
   *  restored on Reset; `null` until a camera placed by its size is measured. */
  view: TV;
  /** The config `addTrial` opened this trial on, overlaid on the instrument's
   *  defaults. Kept so Reset restores the trial's own subject rather than the
   *  bare defaults. */
  configSeed?: Partial<TC>;
  /** Dotted paths the trial's seed config opened as auto. Kept beside
   *  `configSeed`, which cannot carry them: the sentinel is stripped on the way
   *  in, so Reset would otherwise have no way back to the state the trial
   *  opened in. Absent means none. */
  autoSeed?: readonly string[];
  /** Dotted paths this trial has unpinned. The value at such a path stays in
   *  `config` — it is what the field pins back to — but the instrument reads
   *  the resolver's value, or `undefined`, instead. Absent means none. */
  auto?: readonly string[];
  /** This trial's own tool slot. Undefined means it reads the lab's. */
  activeToolId?: string | null;
  /** The extent the trial's sidebar was last dragged to, in pixels. Undefined
   *  until someone moves the seam. */
  sidebarWidth?: number;
  /** The color mode this trial's content is drawn in, apart from the lab's. Absent means `'auto'`: the
   *  content follows the lab. Kept by Clone, Reset and swapping its instrument. */
  colorMode?: ColorModePreference;
  /** What the title bar reads. Undefined — the state a trial opens in, and the
   *  one `setTitle(null)` returns it to — means the instrument's name. */
  title?: string | null;
  /** Which of the trial's collapsible sections are folded, keyed as
   *  `TrialChromeContext.collapsedSections` describes. A key that is absent
   *  takes the section's own default. */
  collapsedSections?: Record<string, boolean>;
  /** The marks on this trial's annotation targets, as `AnnotationsApi.toJSON`
   *  wrote them. Opaque here, and absent for a trial whose instrument declares
   *  no `annotations` — or declares its own `storage`. Not in `state`, which
   *  belongs to the instrument and is typed as such. */
  annotations?: unknown;
  /** This trial's undo history over `state`, made by the trial on its first
   *  snapshot or restored from `undo`. Absent on a new, cloned, reset or
   *  reloaded trial until then. */
  history?: History;
  /** The undo this trial's record was read with, which the trial restores
   *  once it mounts. Once it has a live `history`, that is what is saved. */
  undo?: SavedTrialUndo;
  /** Where the trial's clock stood at its last rate or seek change, for a
   *  trial whose instrument declares `clock`. */
  clock?: ClockPosition;
}

/** A named, saved copy of a trial's config and state, restorable into any
 *  trial running the same instrument. */
export interface SavedSnapshot {
  id: string;
  name: string;
  trialId: string;
  instrumentName: string;
  config: unknown;
  state: unknown;
  /** The trial's `auto` paths when saved; empty means every field was pinned.
   *  Absent on a snapshot saved before snapshots carried them, which loads
   *  over the trial's current set rather than guessing one. */
  auto?: readonly string[];
  /** Where the trial's clock stood when saved; absent for a trial with none. */
  clock?: ClockPosition;
  savedAt: number;
}

/** `auto` follows the OS; the other two are an explicit choice. */
export type LabMode = ColorModePreference;

/** How much room the lab's own chrome takes — the theme's density axis, named
 *  the way the theme names it. A lab's instruments are unaffected: this sizes
 *  the shell around them. */
export type LabDensity = 'compact' | 'comfortable' | 'roomy';

/** A stored trial or snapshot the lab could not load. Its record stays in
 *  storage, unwritten, until `discardUnreadable` deletes it. */
export interface UnreadableRecord {
  kind: 'trial' | 'snapshot';
  id: string;
  instrumentName: string;
  /** The trial's title or the snapshot's name, where the record carries one. */
  label?: string;
  /** What loading it threw, as text. */
  reason: string;
}

/** Everything a lab persists: its trials, its saved snapshots, and the
 *  chosen color mode. */
export interface LabStoreState {
  trials: TrialRecord[];
  savedSnapshots: SavedSnapshot[];
  mode: LabMode;
  /** The lab's tool slot — what a trial with no slot of its own resolves to. */
  activeToolId: string | null;
  /** Per-trial tile extents, keyed by trial id. Opaque here — the
   *  shape belongs to whatever lays the trials out. */
  layout: Record<string, unknown>;
  /** Sidebar sections torn out of their trial. A panel here is not rendered in
   *  its trial's sidebar; the workspace renders it instead. */
  undockedPanels: UndockedPanels;
  /** The instruments this store serializes, migrates and fills configs for.
   *  Null for a store built without them, whose trials look their instrument
   *  up on the lab instead. Not persisted. */
  instruments: InstrumentList | null;
  /** Stored trials and snapshots that failed to load. Not persisted. */
  unreadable: UnreadableRecord[];
}

/** What `useTrialState` hands an instrument: its state and config, with
 *  a setter for each. */
export interface TrialStateHandle<TS, TC> {
  state: TS;
  setState: (next: TS | ((prev: TS) => TS)) => void;
  /** Write a state an edit is passing through: see `RenderContext.draftState`. */
  draftState: (next: TS | ((prev: TS) => TS)) => void;
  config: TC;
  /** The config as stored, before any auto path is resolved. What the control
   *  panel renders, so an auto row pins back to the value it was holding. */
  raw: TC;
  /** Dotted paths this trial has unpinned. */
  auto: ReadonlySet<string>;
  /** Write one config value, by dotted path — `'grid.size'` for a leaf under
   *  an `f.group`, `'cellSize'` for one at the root. */
  setConfig: <P extends ConfigPath<TC> & string>(path: P, value: ValueAtPath<TC, P> | Auto) => void;
}

/** Options for `createLabStore`, which knows nothing about storage. */
export interface CreateLabStoreOptions {
  /** A document already read and migrated — what `openLabStore` hands over. */
  initial?: LabDocument;
  initialMode?: LabMode;
  /** Each instrument's default config, keyed by instrument name, used to fill
   *  the gaps in a stored one. A config saved before its schema grew a branch
   *  arrives holding that branch's defaults rather than `undefined`, and keeps
   *  whatever keys the schema has since stopped naming. */
  configDefaults?: Record<string, () => unknown>;
  /** Each instrument's `migrateConfig`, keyed by instrument name, run on a
   *  stored config before its defaults fill it. */
  configMigrations?: Record<string, (stored: unknown) => unknown>;
  /** Each instrument's `migrateAutoPath`, keyed by instrument name. */
  autoPathMigrations?: Record<string, (stored: string) => string | undefined>;
  /** Each instrument's resolved config schema, keyed by instrument name. What
   *  a trial's auto paths are read against, away from the lab that would
   *  otherwise supply the rules, and what a stored config's values are
   *  repaired against on the way in, as a prefs store repairs its own. */
  configSchemas?: Record<string, ResolvedConfig>;
  /** How each instrument's state survives a reload. Hydration is the first
   *  thing `createLabStore` does, so these have to arrive with the store. */
  serializers?: InstrumentSerializers;
  /** The instruments to serialize, migrate and fill configs for. Given, it
   *  supplies all three and the three fields above are ignored. */
  instruments?: InstrumentList;
}

/** What a store does per instrument on the way in and out. */
export interface InstrumentHooks {
  serializers: InstrumentSerializers;
  configDefaults: Record<string, () => unknown>;
  configMigrations: Record<string, (stored: unknown) => unknown>;
  autoPathMigrations?: CreateLabStoreOptions['autoPathMigrations'];
  configSchemas: Record<string, ResolvedConfig>;
  answers: Record<string, AnswerSource>;
  /** The ids of the tools each instrument declares, keyed by name: a stored trial's tool that its instrument no
   *  longer declares is dropped on the way in. A name with no entry keeps whatever tool its trials hold. */
  toolIds?: Record<string, readonly string[]>;
}

/** Per-instrument serialize/deserialize hooks, keyed by instrument name. An
 *  instrument whose state is already JSON-safe needs no entry. `deserialize`
 *  is handed the config the state was saved against — a trial's own for a
 *  reload, the snapshot's for a load — since a state rebuilt without it can
 *  disagree with the settings sitting next to it. */
export type InstrumentSerializers = Record<
  string,
  | {
      serialize?: (state: unknown) => unknown;
      deserialize?: (data: unknown, config: unknown) => unknown;
    }
  | undefined
>;

/** A trial as it is persisted: its live undo history goes as `undo`. */
export type SerializedTrial = Omit<TrialRecord, 'history'>;

/** Everything a lab persists, under one key, at a known version. */
export interface LabDocument {
  version: number;
  trials: SerializedTrial[];
  saves: SavedSnapshot[];
  layout: Record<string, unknown>;
  /** Sidebar sections torn out of their trial, keyed by trial and section. */
  undockedPanels: UndockedPanels;
  mode: LabMode;
}

/** Migrates a document one version forward. Index `i` in the chain takes a
 *  version-`i` document to version `i + 1`. */
export type Migration = (doc: Record<string, unknown>) => Record<string, unknown>;
