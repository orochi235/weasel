import type { ShortcutInput } from '@weasel-js/gestures';
import type { IconSpec } from '@weasel-js/icons';
import type { MenuEntry } from '@weasel-js/menu';
import type { ColorModePreference } from '@weasel-js/theme';
import type { AppearanceProps } from '@weasel-js/ui/appearance';
import type { ReactNode } from 'react';
import type { ZoomRange } from '../canvas/CameraInput';
import type { AutoReports } from '../config/autoReports';
import type { ConfigPathWrite, ResolvedConfig } from '../config/types';
import type { TrialGuidesChrome } from '../rulers/types';
import type { SavedSnapshot } from '../state/types';

/** A named position in a trial's chrome. Content is not a region — that is
 *  the instrument. The lab's own boxes are named in `LabRegion`. */
export type TrialRegion = 'titlebar' | 'toolbar' | 'palette' | 'sidebar' | 'viewport' | 'status';

/** Where a trial's sidebar sections go: `'dock'` lays them out in a pane beside the trial's body, `'float'` in a
 *  panel over the body that a toggle in the title bar opens, so the body keeps the trial's whole width. */
export type TrialSidebar = 'dock' | 'float';

/** A button that runs once when pressed: it holds no focus and binds no
 *  input. `TCtx` is the chrome context its `onActivate` is handed — a trial's,
 *  or the lab's for a lab-level region. */
export interface CommandItem<TCtx = TrialChromeContext> {
  icon: IconSpec;
  label: string;
  /** Shown in the tooltip, written for the platform it runs on. Not bound here — the trial owns its keymap. */
  shortcut?: ShortcutInput;
  disabled?: boolean;
  /** Why it is disabled, read in its tooltip while it is. */
  disabledReason?: string;
  /** A toggle rather than a command: reads as held down while true. On a rail
   *  it reads as current, as the current tool does. */
  pressed?: boolean;
  /** Handed the chrome context it was declared against, so a contribution can
   *  reach `ctx.saveSnapshot()` and the rest without the `render` escape. A
   *  zero-argument handler stays valid. */
  onActivate: (ctx: TCtx) => void;
}

/** A command in a toolbar, with the looks a bar can give one. */
export interface ToolbarItem<TCtx = TrialChromeContext> extends CommandItem<TCtx> {
  kind?: 'command';
  /** Reddens on hover. For actions that discard work. */
  danger?: boolean;
  /** Render the label beside the glyph rather than only in the tooltip. */
  showLabel?: boolean;
}

/** A button in a toolbar that opens a menu. Its rows are `@weasel-js/menu`
 *  entries, which run themselves; a function is handed the chrome context
 *  each time the menu opens, so it lists what holds then. */
export interface ToolbarMenuItem<TCtx = TrialChromeContext> {
  kind: 'menu';
  /** Absent, the button reads its label. */
  icon?: IconSpec;
  label: string;
  /** Render the label beside the glyph rather than only in the tooltip. */
  showLabel?: boolean;
  /** Shown in the tooltip, written for the platform it runs on. Not bound here — the trial owns its keymap. */
  shortcut?: ShortcutInput;
  disabled?: boolean;
  /** Why it is disabled, read in its tooltip while it is. */
  disabledReason?: string;
  entries: readonly MenuEntry[] | ((ctx: TCtx) => readonly MenuEntry[]);
}

/** What a toolbar holds: commands and menus. */
export type ToolbarEntry<TCtx = TrialChromeContext> = ToolbarItem<TCtx> | ToolbarMenuItem<TCtx>;

/** A tool on a rail: pressing it writes the tool slot under the
 *  contribution's id, and it reads as current while the slot names it. */
export interface ToolItem {
  icon: IconSpec;
  label: string;
  /** Shown in the tooltip, written for the platform it runs on. Not bound here — the trial owns its keymap. */
  shortcut?: ShortcutInput;
  disabled?: boolean;
  /** Why it is disabled, read in its tooltip while it is. */
  disabledReason?: string;
}

/** What a rail holds: tools and commands. A command takes a slot and never
 *  writes the tool slot; it reads as current only while it is `pressed`. */
export type RailItem<TCtx = TrialChromeContext> = ToolItem | CommandItem<TCtx>;

/** A titled block in the sidebar. `stance` and `tint` work as on a
 *  `<PropertyPanel>`: what kind of content the section holds, and which of its
 *  peers it is. */
export interface SidebarSection extends AppearanceProps {
  title: string;
  /** Starts collapsed, until the trial remembers a fold of its own. */
  defaultCollapsed?: boolean;
  /** Offer the tear-out control. On by default; a section that only makes
   *  sense beside its trial sets this false. */
  undockable?: boolean;
  /** Where the tear-out control sends it. Default `'tile'`. */
  undockAs?: 'tile' | 'floating';
  /** Controls drawn in the section's title bar, after the title. They act on the body, so they are hidden while it is folded. */
  actions?: ReactNode;
  /** Take the pane's spare height and hold the body to it. A body with a bounded scroller of its own (`flex: 1 1 0;
   *  min-height: 0; overflow-y: auto`) fits that box and scrolls that part; a body with none scrolls whole. */
  fill?: boolean;
  body: ReactNode;
}

/** A control acting on the view of the trial, not on the trial. */
export interface ViewportControl<TCtx = TrialChromeContext> extends CommandItem<TCtx> {
  /** Reddens on hover. For actions that discard work. */
  danger?: boolean;
}

/** A readout in the status bar. */
export interface StatusReadout {
  /** Short enough for a status bar. Rendered as text. */
  text: string;
  /** Tooltip. */
  title?: string;
}

/** What every contribution shares, whichever chrome it is declared against. */
export interface ContributionBase {
  id: string;
  /** Groups sort by first appearance; items sort within a group by
   *  declaration order. A contribution with no group keeps its own place. */
  group?: string;
  /** Pushes this contribution, and its group, to the far end of the region. */
  end?: boolean;
  /** Puts this contribution, and its group, ahead of every one not marked so,
   *  the built-ins included: a sidebar section above Settings, say. A group with
   *  a member marked so leads even where another member sets `end`. */
  start?: boolean;
}

/**
 * A contribution is data the chrome renders, keyed to a region. Supplying
 * `render` instead of `item` draws the contribution's own content in place of
 * the button, section or readout the region would draw from `item`; `region`,
 * `group`, `start` and `end` still place it, so sharing a group with an `end`
 * member moves it to the far end too.
 */
export type TrialContribution =
  | (ContributionBase & { region: 'titlebar'; item: ToolbarItem; render?: never })
  | (ContributionBase & { region: 'toolbar'; item: ToolbarEntry; render?: never })
  | (ContributionBase & { region: 'palette'; item: RailItem; render?: never })
  | (ContributionBase & { region: 'sidebar'; item: SidebarSection; render?: never })
  | (ContributionBase & { region: 'viewport'; item: ViewportControl; render?: never })
  | (ContributionBase & { region: 'status'; item: StatusReadout; render?: never })
  | (ContributionBase & {
      region: TrialRegion;
      item?: never;
      render: (ctx: TrialChromeContext) => ReactNode;
    });

/**
 * A tool slot a region can reflect and write. Both chrome contexts carry one:
 * a trial's resolves to the lab's when its instrument declares no tools.
 */
export interface ToolSlotContext {
  activeToolId: string | null;
  setActiveTool: (id: string) => void;
  /** The keys that activate each tool now, as the instrument's own input reports them (a weasel scene's live
   *  `ToolsApi.shortcuts`): a tool named here shows these on the rail in place of its declared `shortcut`. */
  toolShortcuts?: Readonly<Record<string, readonly ShortcutInput[]>>;
}

/** What a sidebar region reflects and writes: which sections are folded, and —
 *  where the chrome can tear a section out — where it goes. A trial supplies
 *  all four; a lab supplies the fold state only. */
export interface SidebarSlotContext {
  collapsedSections: Readonly<Record<string, boolean>>;
  setSectionCollapsed: (key: string, collapsed: boolean) => void;
  undockedPanels?: readonly string[];
  undockPanel?: (sectionId: string, as?: 'tile' | 'floating') => void;
}

/**
 * A contribution as a region renderer sees it. A renderer checks the region
 * name against its own and narrows `item` itself, which is what lets one
 * renderer serve both chromes — the trial's and the lab's — without knowing
 * which context it was handed.
 */
export interface RegionContribution<TCtx> extends ContributionBase {
  region: string;
  item?: unknown;
  render?: (ctx: TCtx) => ReactNode;
}

/**
 * Everything a contribution can read about the trial it is being rendered
 * into. Replaces the three separate slot contexts, which each carried a
 * hand-picked subset.
 */
export interface TrialChromeContext extends ToolSlotContext, SidebarSlotContext {
  trialId: string;
  instrumentName: string;
  /** What the title bar reads, which is the instrument's title (or, lacking
   *  one, its name) until something calls `setTitle`. */
  title: string;
  /** Retitle this trial; `null` restores the instrument's title. Persisted with
   *  the trial, so a title survives a reload. */
  setTitle: (title: string | null) => void;
  isLastTrial: boolean;

  /** The camera's magnification: a 2D view's zoom, or an orbit's opening distance over its distance now. Null
   *  when the trial has no camera zoom, which is not the same as being 3D. */
  zoom: number | null;
  setZoom: (z: number) => void;
  /** How far the trial's camera zooms, as `setZoom` clamps to it. Absent with no camera registered. */
  zoomRange?: ZoomRange;
  /** `false` when `zoom` is not a scale of the world, as an orbit's magnification is not: the chrome then draws no
   *  scale bar. Absent reads as `true`. */
  zoomIsWorldScale?: boolean;

  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  /** Runs the action `id` registered in this trial, with `params`, as the canvas's own bindings would: a palette
   *  command firing one of a scene canvas's actions. Whether it ran: false for an id nothing in the trial registers,
   *  or an action that passed. */
  runAction: (id: string, params?: unknown) => boolean;

  /** Whether the lab mounts a loupe, which the trial's toggle drives. The loupe toggle is offered only while one
   *  is. */
  hasLoupe: boolean;
  /** Whether the trial's loupe is turned on. */
  loupeOn: boolean;
  toggleLoupe: () => void;
  /** Whether the eyedropper is on, offered beside the loupe toggle: a click on
   *  the stage picks the color under it, and one inside a lens what it shows. */
  dropperOn: boolean;
  toggleDropper: () => void;
  /** The color last picked, by the eyedropper or inside a lens; `null` before one. */
  pickedColor: string | null;

  /** The trial's rulers, guides and snapping to them, while a camera in it offers rulers: what is shown and the
   *  switch for each, which the Guides menu offers. Absent while none does. */
  guides?: TrialGuidesChrome;

  /** Whether the trial sits in a `<Lightbox>` — every `<Workspace>` tile does
   *  unless the workspace turned it off. The expand toggle is offered only
   *  while it does. */
  canExpand: boolean;
  /** Whether the trial is showing in its lightbox. */
  expanded: boolean;
  toggleExpanded: () => void;

  /** The instrument's controls, resolved against the lab's rules. Empty for an instrument declaring no `config`. */
  configSchema: ResolvedConfig;
  config: unknown;
  /** The trial's unpinned paths. `config` stays raw, so a control drawn from
   *  it sits at the value un-pinning writes back. */
  auto: ReadonlySet<string>;
  /** The values the instrument reported for its auto paths (`RenderContext.reportAuto`), which the
   *  settings panel quotes. Absent for a chrome mounted without a trial. */
  reported?: AutoReports;
  setConfig: (key: string, value: unknown) => void;
  /** Writes a value an edit is passing through — a slider's drag, a number being typed — which the trial records
   *  as one undo step with the `setConfig` it settles on, however long the edit pauses. A `<ControlPanel>`'s
   *  `draftConfig`. A context built without one drafts through `setConfig`. */
  draftConfig?: (key: string, value: unknown) => void;
  /** Writes several values as one undo step: a `<ControlPanel>`'s `setConfigs`. */
  setConfigs?: (writes: readonly ConfigPathWrite[]) => void;
  /** The lab's values for the schema `configSchema` is drawn over, which `config` does not hold.
   *  `setConfig` writes a path of that schema there. */
  overValues?: Readonly<Record<string, unknown>>;

  /** Which of this trial's collapsible sections are folded. A sidebar
   *  section's key is its contribution id; a section *inside* a contribution —
   *  a control panel's property group — is keyed `<contribution id>/<label>`.
   *  A section absent here is at its own default. Persisted with the trial. */
  collapsedSections: Readonly<Record<string, boolean>>;
  /** Fold or unfold one section, keyed as `collapsedSections` is. */
  setSectionCollapsed: (key: string, collapsed: boolean) => void;

  /** The color mode the trial's content is drawn in: `'auto'` follows the lab's. Persisted with the trial, and
   *  offered as the `mode` switch beside Undo and Redo on a trial whose instrument draws no canvas or stage. */
  colorMode: ColorModePreference;
  setColorMode: (mode: ColorModePreference) => void;

  /** Section ids this trial currently has torn out of its sidebar. */
  undockedPanels: readonly string[];
  /** Tear a sidebar section out into the workspace. */
  undockPanel: (sectionId: string, as?: 'tile' | 'floating') => void;
  /** Put a torn-out section back in the sidebar. */
  dockPanel: (sectionId: string) => void;

  savedSnapshots: SavedSnapshot[];
  saveSnapshot: (name?: string) => void;
  loadSnapshot: (snapshotId: string) => void;

  clone: () => void;
  reset: () => void;
  close: () => void;
}
