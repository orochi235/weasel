import type { MenuDef } from '@weasel-js/routing';
import type { StorageAdapter } from '@weasel-js/storage';
import type { ColorList, Theme } from '@weasel-js/theme';
import type { ReactNode } from 'react';
import type { CameraGestures } from '../canvas/cameraGestures';
import type { LabContribution } from '../chrome/labTypes';
import type { TrialContribution, TrialSidebar } from '../chrome/types';
import type { ClockCapability } from '../clock/trialClock';
import type { LabOver } from '../config/over';
import type { ConfigRule, LeafRenderer } from '../config/types';
import type { InstrumentList } from '../instrument/types';
import type { LoupePreset } from '../loupe/presets';
import type { LabDensity, LabMode, TrialRecord } from '../state/types';
import type { TrialTool } from '../tools/types';
import type { LabPage } from './LabSwitcher';
import type { LabMenus } from './labMenus';
import type { PresentationSeed } from './openLab';
import type { PresentedTransportOptions } from './presentation';
import type { PresentationMessageOptions } from './presentationMessages';

/** What `<Lab>` takes whether or not it persists: every prop of
 *  {@link LabProps} but `storageKey` and `storage`. */
export interface LabBaseProps {
  /** May change while mounted. An instrument that is a different object from
   *  the last render counts as replaced and its open trials' configs are
   *  refilled, so hoist or memoize the list. Omitted or empty, the lab has no
   *  trials: `children` are its body, and a history the body hands over with
   *  `useTrialHistory` gets the lab's Undo and Redo and their keys. */
  instruments?: InstrumentList;
  /** The instruments a lab with no trials opens, a trial of each, in order. Default: the first of
   *  `instruments`. A presented lab whose `seed` names no instrument opens the first of these, and
   *  given an empty list, presents no trial. */
  opening?: readonly string[];
  /** The lab's own clock: one time that every trial whose instrument declares
   *  `clock: 'lab'` plays on, and that `useTrialClock` falls back to outside
   *  any trial. A stored lab keeps where it stands. Read once, at mount. */
  clock?: ClockCapability;
  /** The color mode the lab opens in: `'light'`, `'dark'`, or `'auto'` to follow the system. Default `'auto'`; a
   *  stored lab keeps the mode it was last switched to over this. A later change switches the lab. */
  mode?: LabMode;
  /** How much room the lab's chrome takes. Default `'comfortable'`; a lab whose
   *  window is the whole app, rather than a panel beside one, reads better at
   *  `'roomy'`. The trials' own contents are unaffected. */
  density?: LabDensity;
  /** The theme the lab's chrome resolves against, applied at `mode` and
   *  `density`. Default `interstellarTheme`; extend it rather than replace it to
   *  keep the lab's look while changing a few tokens. */
  theme?: Theme;
  /** Rendered while a stored lab loads. Default: the lab's empty shell. */
  fallback?: ReactNode;
  /**
   * Colors composing the interstellar theme's cosmic backdrop. Each becomes
   * one radial-gradient blob on the dark void base, in a fixed spread of
   * positions; extras wrap around. A theme ramp resolves against the lab's
   * theme; a function list gives as many blobs as there are positions.
   * Ignored unless the resolved mode is dark.
   */
  nebula?: ColorList;
  /** The lab's name, in its header. */
  title?: string;
  /** Set as `document.title` while the lab is mounted. */
  documentTitle?: string;
  /** The project's other labs. Given two or more, the title becomes the way to
   *  reach them — the same switcher `<LabShell>` renders, so a lab reached from
   *  one is not a dead end. */
  pages?: readonly LabPage[];
  /** The path the switcher marks as open. Defaults to the current location. */
  path?: string;
  /** Rendered in the shell's footer, below the workspace. */
  footer?: ReactNode;
  /** Contributions added to every trial's chrome, after the instrument's own. */
  chrome?: readonly TrialContribution[];
  /** Contributions to the lab's own chrome — its header bar, its sidebar, its
   *  tool rail and its footer — rather than to every trial's. Rendered after
   *  `children` and `footer`, which stay the way a lab drops arbitrary content
   *  into those same two boxes. */
  labChrome?: readonly LabContribution[];
  /** The loupe over the lab body, driven by every trial's Loupe toggle. Default `LOUPE_FULL`, the lens overlay;
   *  `false` mounts none. */
  loupe?: LoupePreset | false;
  /** Built-in contribution ids to drop. Throws on an id that is not there. */
  suppress?: readonly string[];
  /** Contribution ids whose buttons to hide while keeping what they bind: `['undo', 'redo']` takes every trial's
   *  undo row away and leaves Mod+Z stepping the trial. Throws on an id that is not there. */
  hide?: readonly string[];
  /** Where every trial's sidebar sections go. Default `'dock'`, a pane beside the trial's body; `'float'` puts them
   *  in a panel over the body, opened from a Settings toggle (`panel`) in the title bar. */
  sidebar?: TrialSidebar;
  /** Whether a double-click on a trial also opens it in its lightbox, beside
   *  the title bar's expand toggle every trial has. Off by default; a
   *  function decides per trial, by its record. */
  expandOnDoubleClick?: boolean | ((trial: TrialRecord) => boolean);
  /** Offer the header's add-trial control. Default `true`; a lab that opens
   *  trials some other way passes `false`. */
  addTrial?: boolean;
  /** Offer the header's zoom controls, which act on the focused trial's camera
   *  and answer Mod+=, Mod+- and Mod+0. Default `true`. */
  zoom?: boolean;
  /** Render the lab's header bar: its title, add-trial and zoom controls,
   *  header contributions and theme switcher. Default `true`; `false` drops
   *  all of them, the zoom keys with the controls, for a lab embedded in a page
   *  that frames it. `children` go in the header, so they go too, except in a
   *  lab with no trials, where they are its body and stay. */
  header?: boolean;
  /** Menus added to the lab's menu bar, between its built-in Lab and View. A menu keyed `lab`
   *  or `view` adds its rows to that built-in menu instead. Memoize or hoist. */
  menus?: LabMenus;
  /** Draw the lab's menus in its header, between the title and the controls. Default `true`.
   *  In a header too narrow for every control, those the menus also hold (add trial, zoom and
   *  the theme switch) give way to them. Dropped with the header (`header={false}`) and while
   *  presenting. */
  menuBar?: boolean;
  /** Whether marks show at first, in a lab with an instrument declaring
   *  `annotations`: its targets' overlays, each trial's Marks section and
   *  export, and the drawing tools in the rail. Default `true`. View → Marks
   *  turns them on and off, and a stored lab keeps that choice over this.
   *  Hidden marks are kept, not dropped. */
  marks?: boolean;
  /** Register the lab's canvases with the devtools hook (`@weasel-js/devtools/mount`'s `ShellDevtools`), for the
   *  devtools panel and the browser extension. Default: in a development build only, unless a `devtools` entry
   *  provided above the lab (`devtoolsOff` among them) says otherwise. `false` withholds it; `true` mounts it in a
   *  production build too. */
  devtools?: boolean;
  /** Offer the keyboard shortcut sheet: `shortcuts.show` on Shift+/, a row in the Lab menu, and the sheet, listing
   *  every key bound in the lab and the focused trial. Default `true`. */
  shortcuts?: boolean;
  /** Menus a right-click over a trial's camera opens, picked by each def's `when` (a camera
   *  reports no body, so `when: {}` matches anywhere on it). Rows name commands registered in
   *  the lab. Memoize or hoist. */
  contextMenus?: readonly MenuDef[];
  /** Tools offered lab-wide. A trial whose instrument declares none of its own
   *  reflects and writes this slot. */
  tools?: readonly TrialTool[];
  /** Rules run over every instrument's config leaves, before labkit's own
   *  inference — where a lab states a convention once instead of annotating
   *  each field. Memoize or hoist. */
  configRules?: readonly ConfigRule[];
  /** Control overrides and app-defined kinds for every trial's settings panel.
   *  Keys are config paths (checked first) or leaf kinds. Memoize or hoist. */
  renderers?: Record<string, LeafRenderer>;
  /** The values of the schemas instruments' configs are drawn over (`f.schema(nodes, { over })`), and
   *  their writer: the app's, which its own surfaces for that schema read too. Omitted, the lab keeps
   *  them in memory, shared by every trial. */
  over?: LabOver;
  /** Header content after the lab's own controls; in a lab with no trials, its body instead. */
  children?: ReactNode;
  /** Start presenting: one trial, opened on `seed`, without the lab's chrome or
   *  its own. `?present` in the page's URL does the same. Read once, at mount.
   *  A stored lab presents from its own records, under `storageKey` +
   *  `':present'`, so an embed never shows or changes the full lab's trials. */
  present?: boolean;
  /** The trial a lab that starts presenting opens on. A store that already
   *  holds a trial opened on this same seed keeps it; a changed seed replaces
   *  it. Naming no instrument where `opening` is empty, it opens no trial. Ignored unless the lab
   *  starts presenting. */
  seed?: PresentationSeed;
  /** Gestures every trial's camera takes, over its instrument's own one by
   *  one — `{ wheel: false, drag: false }` lets the page scroll past an embed. */
  gestures?: CameraGestures;
  /** Play controls over a presented trial whose instrument declares a clock:
   *  hidden in a box too narrow for them, answering Space and friends, and
   *  replaying an ended run after a hold until a visitor touches them.
   *  Default `true`; options say how narrow is too narrow. */
  transport?: boolean | PresentedTransportOptions;
  /** Start presenting as a still, for a poster to be taken of it: every clock
   *  paused — at this many ms, or where it opens for `true` — with no play
   *  controls, nothing read from or written to storage, and `lk-lab--still-ready`
   *  on the lab's root once it has painted: its fonts loaded, the presented trial's body committed and its clock,
   *  if it declares one, registered and held. An instrument showing a fallback inside a Suspense boundary of its
   *  own has painted as far as the lab can tell. `?still` and `?still=<ms>` in the
   *  page's URL do the same. Read once, at mount. */
  still?: boolean | number;
  /** Whether a presented lab answers its host page's `labkit:play`,
   *  `labkit:pause`, `labkit:seek` and `labkit:query` messages and posts its
   *  `labkit:state` back. Default `true`; options name the lab and say which
   *  origins it takes messages from and posts its state to. */
  messages?: boolean | PresentationMessageOptions;
}

/** Props for `<Lab>`. With a `storageKey` the lab persists — to IndexedDB
 *  unless `storage` names another substrate — and both are read once, at
 *  mount. Without one, nothing persists. A `storageKey` ending in `':present'`
 *  is reserved for a lab's presentation, and `<Lab>` throws a `RangeError` for it. */
export type LabProps = LabBaseProps &
  (
    | { storageKey?: undefined; storage?: undefined }
    | { storageKey: string; storage?: StorageAdapter }
  );
