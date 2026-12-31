import type { PrefGroup, PrefSection } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import type { AppearanceProps } from '@weasel-js/ui/appearance';
import { type HoldProps, holdScope } from '@weasel-js/ui/components/Disabled';
import { slotShows } from '@weasel-js/ui/components/Field';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';
import { PrefsSource } from '@weasel-js/ui/components/PrefsSource';
import {
  type CollapseProps,
  type PropertyAlign,
  PropertyList,
  type PropertyListPack,
  PropertyPanel,
  type PropertyRowLayout,
  type PropertySpacing,
  PropertySpan,
} from '@weasel-js/ui/components/Properties';
import { type ReactNode, useMemo } from 'react';
import { resolveAutoConfig } from '../config/autoConfig';
import { type AutoReports, withAutoReports } from '../config/autoReports';
import type { ConfigPathWrite, LeafRenderer, ResolvedConfig } from '../config/types';
import { type ControlPack, gridOf } from './controlPack';
import { FieldChoicesContext, useFieldChoicesOf } from './fieldChoices';
import { useLabConfigSource } from './labSource';
import { usePanelAuto, usePanelWrites } from './panelAuto';
import { panelRows } from './panelRows';

export type { ControlPack } from './controlPack';

/** Props for {@link ControlPanel}. */
export interface ControlPanelProps<TC extends Record<string, unknown>>
  extends AppearanceProps,
    HoldProps {
  /** The config schema to draw, resolved: `useResolvedConfig(f.schema({ … }))`, or a trial's `configSchema`. */
  schema: ResolvedConfig;
  config: TC;
  /** Writes one value. The path is dotted for a leaf inside an `f.group`, and
   *  the bare key for one at the root. A `.resettable()` group's reset is one
   *  write too, of the group's whole value at the group's own path, and a reset
   *  of the whole panel writes the whole config at `''`, as `withConfigValueAt` takes it. */
  setConfig: (path: string, value: unknown) => void;
  /** Writes several values as one step, where a reset reaches settings no one path holds: a group's, and a setting
   *  outside it that one of its aliases shows. Omitted, each is a `setConfig` of its own, and an undo step. */
  setConfigs?: (writes: readonly ConfigPathWrite[]) => void;
  /**
   * Writes a value an edit is passing through: each keystroke of a typed
   * number or text, each move of a slider's drag. Given, the instrument can
   * follow the edit while `setConfig` hears only the value it settles on,
   * once, which is one undo step. Omitted, a typed field writes only on Enter
   * or blur, and Escape writes nothing; a slider writes as it moves. An edit
   * that ends in a cancel writes back here what its first draft wrote over,
   * and then the `AUTO` sentinel where the path was in `auto`.
   */
  draftConfig?: (path: string, value: unknown) => void;
  /** What is wrong with a value, by its path: each shows under its row, as an alert, and a custom row is
   *  handed its own as `error`. A paired row shows its cells'. */
  errors?: Readonly<Record<string, ReactNode>>;
  /**
   * Control overrides and app-defined kinds, PrefsForm-style. Keys are config
   * paths (checked first) or leaf kinds. A renderer returning `null` collapses
   * the row; entries override the built-in rows on collision.
   */
  renderers?: Record<string, LeafRenderer>;
  /**
   * The schema this one's aliases point into. Default: this schema itself. A
   * panel drawn from a schema of aliases into another passes that other: each
   * alias row is drawn as the leaf of it at the alias's path, reads and writes
   * `config` at that path, and is hidden and disabled by that leaf's
   * conditions as well as its own. Those conditions read `config`, and that
   * schema's defaults where `config` holds nothing. A condition of this
   * schema's own may read a setting of that one the same way: hand
   * `resolveConfigSchema` that schema too, or it refuses the condition.
   * Defaults to the schema's own `over`.
   */
  over?: PrefGroup | PrefSection;
  /** How rows pack into the two-column grid, which drops to one column where
   *  the panel is too narrow for two. Defaults to `'pairs'`, two rows to a
   *  line; `'auto'` sets narrow controls two to a line and lets the ones that
   *  need the width span it; `'one-up'` gives each row its own line, except
   *  neighboring color rows, which still share one. */
  pack?: ControlPack;
  /** Where a row's label sits relative to its control. Defaults to `'inline'`,
   *  beside it; `'block'` puts every label above its control. */
  layout?: PropertyRowLayout;
  /** The `MotifFrame` motif every group and section is drawn in, as `stereo()`,
   *  where it names none of its own. Unset, they keep the default card. */
  motif?: Motif;
  /** Room the rows get. Passed straight to the property list. */
  spacing?: PropertySpacing;
  /** Cross-axis alignment of an inline row's label and control. */
  align?: PropertyAlign;
  /**
   * Fold each section away behind a twisty, starting `'open'` or `'closed'`.
   * Unset draws the heading alone, as the panel always has — unless a section
   * in the schema declares how it opens, which makes that section foldable on
   * its own and outranks this for that one section.
   */
  collapse?: 'open' | 'closed';
  /**
   * Which sections are folded, keyed as `onCollapse` reports them. Given, the
   * panel keeps no state of its own: every toggle arrives at `onCollapse`
   * instead, which is where a lab that remembers a trial's sections writes
   * them.
   */
  collapsed?: Readonly<Record<string, boolean>>;
  /** A fold moved. The key is a group's own path, or a section's label after a
   *  `#` and its group's path: `#Advanced` at the root, `look#Advanced` inside
   *  the group at `look`. A `#` in the path or the label is written `%23`, and
   *  a `%` is written `%25`. */
  onCollapse?: (key: string, collapsed: boolean) => void;
  /** Dotted paths currently unpinned. A row in this set reads out `auto` beside its live, ghosted control,
   *  an edit to which writes the new value and so pins it, and clicking its label writes the sentinel back
   *  through `setConfig`. Omitted, the panel keeps the set itself, starting from the leaves that say
   *  `.initial(AUTO)`: the labels still toggle and the sentinel never reaches `setConfig`, which would
   *  otherwise store it as the row's value. */
  auto?: ReadonlySet<string>;
  /** Values the instrument says it used for auto paths, by dotted path: what `RenderContext.reportAuto`
   *  collects. An auto row reads its report over its resolver's value; a pinned row's report is ignored. */
  reported?: AutoReports;
  /** Draw leaves marked `hidden`. */
  showHidden?: boolean;
  /** Paths whose rows are marked as changed, as `PrefsForm`'s `changed` marks them: what differs from a
   *  default, or from what was last saved, is the caller's to say. A paired row is marked when any of its
   *  cells is named, and an alias row when the leaf it shows is. */
  changed?: ReadonlySet<string>;
  /** Heads the panel. With `title`, any appearance prop given, or with the panel
   *  made to fold, the rows sit in a `<PropertyPanel>` carrying them; with
   *  none, they are the bare list. */
  title?: ReactNode;
  /** Give the whole panel a twisty that folds it down to its title. Its state
   *  rides with the sections': the key is `''`, the root's own path, in both
   *  `collapsed` and `onCollapse`. Implied where `collapsed` holds that key. */
  collapsible?: boolean;
  /** Start the panel folded. Implies `collapsible`. */
  defaultCollapsed?: boolean;
  /** When a twisty shows, the panel's and each section's: `'folded'` hides it
   *  while the contents are open and lets a press on the title fold them. */
  twisty?: CollapseProps['twisty'];
  className?: string;
}

/**
 * What the instrument is reading, with what it reported over that. A row draws and reports from this
 * rather than calling its own resolver against the raw config, which would disagree with the instrument
 * whenever a resolver depends on another auto path.
 */
function useShown<TC>(
  resolved: ResolvedConfig,
  config: TC,
  auto: ReadonlySet<string>,
  reported: AutoReports | undefined,
): TC {
  return useMemo(
    () =>
      auto.size > 0
        ? withAutoReports(resolveAutoConfig(resolved, config, auto), reported, auto, resolved)
        : config,
    [resolved, config, auto, reported],
  );
}

/** How each section of a panel folds: what `panelRows` hands a section's list, keyed by the section. */
function sectionFold(
  gridPack: PropertyListPack,
  {
    collapse,
    collapsed,
    onCollapse,
    twisty,
  }: Pick<
    ControlPanelProps<Record<string, unknown>>,
    'collapse' | 'collapsed' | 'onCollapse' | 'twisty'
  >,
) {
  const folds = collapse !== undefined || collapsed !== undefined || onCollapse !== undefined;
  const startsFolded = collapse === 'closed';
  return (key: string, declared?: boolean, grid: PropertyListPack = gridPack) => ({
    pack: grid,
    // A section that declares how it opens is foldable whether or not the lab
    // asked for folds — there is nothing else for the declaration to mean.
    collapsible: folds || declared !== undefined,
    twisty,
    defaultCollapsed: declared ?? startsFolded,
    collapsed: collapsed ? (getOwn(collapsed, key) ?? declared ?? startsFolded) : undefined,
    onCollapsedChange: onCollapse ? (next: boolean) => onCollapse(key, next) : undefined,
  });
}

/** How the whole panel folds, or `undefined` where it does not. A remembered root fold implies that it does, as a
 *  controlled state does for every other fold; the sections' own `collapsed` keys and `onCollapse` do not, or a lab
 *  remembering only sections would get one. */
function panelFold({
  collapsible,
  defaultCollapsed,
  collapsed,
  onCollapse,
  twisty,
}: Pick<
  ControlPanelProps<Record<string, unknown>>,
  'collapsible' | 'defaultCollapsed' | 'collapsed' | 'onCollapse' | 'twisty'
>): CollapseProps | undefined {
  const held = collapsed === undefined ? undefined : getOwn(collapsed, '');
  if (!(collapsible ?? (defaultCollapsed !== undefined || held !== undefined))) return undefined;
  return {
    collapsible: true,
    twisty,
    defaultCollapsed,
    collapsed: collapsed ? (held ?? defaultCollapsed ?? false) : undefined,
    onCollapsedChange: onCollapse ? (next: boolean) => onCollapse('', next) : undefined,
  };
}

/** Render an instrument's config schema as a stack of controls, each writing
 *  back through `setConfig`. Built on the property rows, so a lab's controls
 *  are the same aligned, themed rows the rest of the kit uses. */
export function ControlPanel<TC extends Record<string, unknown>>({
  disabled,
  disabledReason,
  readOnly,
  readOnlyReason,
  ...props
}: ControlPanelProps<TC>) {
  return holdScope(
    { disabled, disabledReason, readOnly, readOnlyReason },
    <PanelBody {...props} />,
  );
}

function PanelBody<TC extends Record<string, unknown>>({
  schema: resolved,
  config,
  setConfig,
  setConfigs,
  draftConfig,
  errors,
  renderers,
  over: overGiven,
  pack = 'pairs',
  layout = 'inline',
  motif,
  spacing,
  align,
  collapse,
  collapsed,
  onCollapse,
  collapsible,
  defaultCollapsed,
  twisty,
  auto: given,
  reported,
  showHidden = false,
  changed,
  title,
  className,
  ...appearance
}: Omit<ControlPanelProps<TC>, keyof HoldProps>) {
  const choices = useFieldChoicesOf(resolved.group);
  const over = overGiven ?? resolved.over;

  const autoSet = usePanelAuto(given, resolved);
  const { auto } = autoSet;
  const shown = useShown(resolved, config, auto, reported);
  const { setRowAuto, ...writes } = usePanelWrites(
    autoSet,
    { group: resolved.group, over, asker: resolved.asker },
    config,
    { setConfig, setConfigs, draftConfig },
    shown,
  );
  const prefs = useLabConfigSource({
    resolved,
    config,
    shown,
    setConfig: writes.setConfig,
    setConfigs: writes.setConfigs,
    draftConfig: writes.draftConfig,
    cancelDraft: writes.cancelDraft,
    auto,
    setRowAuto,
    over,
  });

  const gridPack = gridOf(pack);
  const fold = sectionFold(gridPack, {
    collapse,
    collapsed,
    onCollapse,
    twisty,
  });
  const { body, lift, loosePaths, rootActions, rootResets } = panelRows({
    resolved,
    config,
    shown,
    ...writes,
    errors,
    renderers,
    over,
    showHidden,
    spacing,
    align,
    auto,
    setRowAuto,
    changed,
    prefs,
    motif,
    fold,
  });

  const rows = { pack, layout, grid: gridPack };
  // Whether the title draws, by the test PropertyPanel draws it by: a null, false or empty one is no title.
  const hasTitle = slotShows(title);
  const titled = hasTitle
    ? lift(title, loosePaths(resolved.group, ''))
    : { path: undefined, control: undefined };
  // With no title row to carry them, the root's resets sit above its rows, as a tab's do, and fold with them.
  const resets = hasTitle ? [] : rootResets(rows);
  const list = (
    <PropertyList
      pack={gridPack}
      spacing={spacing}
      align={align}
      className={className ? `lk-control-panel ${className}` : 'lk-control-panel'}
    >
      {resets.length > 0 && <PropertySpan className="lk-control-resets">{resets}</PropertySpan>}
      {body(resolved.group, '', rows, titled.path)}
    </PropertyList>
  );
  const rootFold = panelFold({ collapsible, defaultCollapsed, collapsed, onCollapse, twisty });
  const panel =
    !hasTitle && !Object.values(appearance).some((v) => v !== undefined) && !rootFold ? (
      list
    ) : (
      <PropertyPanel
        className="lk-control-panel-frame"
        title={title}
        actions={hasTitle ? rootActions(titled.control, rows) : undefined}
        {...appearance}
        spacing={spacing}
        {...rootFold}
      >
        {list}
      </PropertyPanel>
    );
  return (
    <PrefsSource source={prefs}>
      <FieldChoicesContext.Provider value={choices}>{panel}</FieldChoicesContext.Provider>
    </PrefsSource>
  );
}
