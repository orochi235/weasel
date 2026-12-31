import { isPrefLeaf, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import { opensFromBar } from '@weasel-js/ui/components/PrefsBar';
import {
  PropertyGroup,
  PropertyNote,
  PropertySpan,
  Subpanel,
} from '@weasel-js/ui/components/Properties';
import { Fragment, type ReactNode } from 'react';
import { boundAction } from '../config/boundAction';
import { configPathJoin, configValueAt, schemaNodeAt } from '../config/path';
import { bareStateAt } from './bareState';
import { ControlBar } from './ControlBar';
import { ControlRow } from './ControlRow';
import type { Rows } from './controlPack';
import { bareSpans } from './fields';
import { resetCloses } from './labSource';
import { groupKey, headingActions, type liftedControl } from './panelHeadings';
import { keepsOwnRow } from './panelPaths';
import type { PanelRowsSource } from './panelRows';
import { ResetGroup } from './ResetGroup';
import { controlReadingAt } from './rowAuto';
import { PairedRow } from './rows';

/** A panel's source with what its conditions say of each path, fixed for one draw of its rows. */
export interface PanelScope<TC extends Record<string, unknown>> extends PanelRowsSource<TC> {
  enabled: (path: string) => boolean;
  visible: (path: string) => boolean;
  active: (path: string) => boolean;
}

/** The parts of a panel's drawing a node recurses into. */
export interface PanelDraw {
  /** `children` in a list packed as `rows` says. */
  list(rows: Rows, children: ReactNode): ReactNode;
  /** One node: a group to recurse into or a row to draw. */
  node(path: string, rows: Rows): ReactNode;
  /** One group's children; `lifted` is a loose leaf already drawn in its heading. */
  body(group: PrefGroup, at: string, rows: Rows, lifted?: string): ReactNode;
  /** A heading's control lifted into its title row. */
  lift(heading: ReactNode, paths: readonly string[]): ReturnType<typeof liftedControl>;
  loosePaths(group: PrefGroup, at: string): string[];
}

/** A leaf's row. */
function leafRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  leaf: PrefLeaf,
  path: string,
  rows: Rows,
): ReactNode {
  return (
    <ControlRow
      key={path}
      path={path}
      leaf={leaf}
      resolved={s.resolved}
      config={s.config}
      shown={s.shown}
      setConfig={s.setConfig}
      setConfigs={s.setConfigs}
      actionConfig={s.actionConfig}
      draftConfig={s.draftConfig}
      cancelDraft={s.cancelDraft}
      error={s.errors && getOwn(s.errors, path)}
      renderers={s.renderers}
      pack={rows.pack}
      layout={rows.layout}
      auto={s.auto}
      setRowAuto={s.setRowAuto}
      changed={s.changed}
      disabled={!s.enabled(path)}
      over={s.over}
    />
  );
}

/** A group drawn `as: 'bar'`: its leaves as one strip of controls. */
function barRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
  rows: Rows,
): ReactNode {
  return (
    <ControlBar
      key={path}
      group={group}
      path={path}
      visible={s.visible}
      enabled={s.enabled}
      active={s.active}
      value={(p, leaf) => controlReadingAt(s, p, leaf).value}
      siblings={(p) => {
        const leaf = schemaNodeAt(s.resolved.group, p);
        return leaf && isPrefLeaf(leaf) ? controlReadingAt(s, p, leaf).siblings : undefined;
      }}
      read={(p) => configValueAt(s.shown, p)}
      write={s.setConfig}
      bind={(leaf) =>
        boundAction(leaf, {
          config: s.config as Record<string, unknown>,
          setConfig: s.actionConfig,
          read: (p) => s.prefs.valueAt(p).value,
        })
      }
      draft={s.draftConfig}
      cancel={s.cancelDraft}
      keepsRow={(p, leaf) => keepsOwnRow(s.resolved, s.renderers, p, leaf)}
      row={(p) => draw.list(rows, draw.node(p, rows))}
      open={(inner, at) => openGroup(s, draw, drawsAny, inner, at, rows)}
      reset={barResets(s, drawsAny, group, path)}
    />
  );
}

/** `rows` under a heading of their own, which the section's heading above no longer heads. */
function underOwnHeading(rows: Rows): Rows {
  const { heading: _above, ...own } = rows;
  return own;
}

/** Whether a group draws its rows with no chrome of its own: one with no name (core's rule for an empty
 *  `PrefGroup.name`), a fragment, or one named as the section heading it already sits under. */
const mergesUnder = (group: PrefGroup, rows: Rows): boolean =>
  group.name === '' || group.as === 'fragment' || group.name === rows.heading;

/** The reset in the heading of a group that says `resettable`. */
function groupReset<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  group: PrefGroup,
  path: string,
): ReactNode {
  return group.resettable ? (
    <ResetGroup
      key={path}
      group={group}
      path={path}
      source={s.prefs}
      closes={resetCloses(s, [path])}
    />
  ) : undefined;
}

/** What a bar's line ends with: the bar's own reset, then each of the resettable groups it draws as runs, at any
 *  depth. A run has no heading of its own to carry one; a group the bar opens from a button carries its own. */
function barResets<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
): ReactNode[] | undefined {
  const own = groupReset(s, group, path);
  const all = [...(own ? [own] : []), ...runResets(s, drawsAny, group, path)];
  return all.length > 0 ? all : undefined;
}

/** The resets of the resettable groups under `group` that a bar draws as runs: every group a bar does not open from
 *  a button (`opensFromBar`, the test `groupBarNodes` makes), while it draws anything. */
function runResets<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
): ReactNode[] {
  return Object.entries(group.children).flatMap(([key, child]) => {
    const at = configPathJoin(path, key);
    if (isPrefLeaf(child) || opensFromBar(child.as) || !drawsAny(at)) return [];
    const own = groupReset(s, child, at);
    const inner = runResets(s, drawsAny, child, at);
    return own ? [own, ...inner] : inner;
  });
}

/** The resets of the resettable groups among `paths` that merge into the rows around them, and so draw no heading
 *  of their own to carry one, looked for through every group that merges. */
export function mergedResets<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  paths: readonly string[],
  rows: Rows,
): ReactNode[] {
  return paths.flatMap((path) => {
    const found = schemaNodeAt(s.resolved.group, path);
    if (!found || isPrefLeaf(found) || found.as === 'bar' || found.as === 'tab') return [];
    if (!drawsAny(path) || !mergesUnder(found, rows)) return [];
    const own = groupReset(s, found, path);
    const inner = mergedResets(s, draw, drawsAny, draw.loosePaths(found, path), rows);
    return own ? [own, ...inner] : inner;
  });
}

/** What the heading over a group's rows offers to reset: the group, and each group that merges into it. */
function headingResets<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
  rows: Rows,
): ReactNode[] {
  const own = groupReset(s, group, path);
  const merged = mergedResets(s, draw, drawsAny, draw.loosePaths(group, path), rows);
  return own ? [own, ...merged] : merged;
}

/** A group whose name stands apart from its rows, on a tab or on the button that opens it from a bar: its rows
 *  under what its heading would hold. */
export function openGroup<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
  under: Rows,
): ReactNode {
  const rows = underOwnHeading(under);
  const resets = headingResets(s, draw, drawsAny, group, path, rows);
  return draw.list(
    under,
    <>
      {group.description && <PropertyNote>{group.description}</PropertyNote>}
      {resets.length > 0 && <PropertySpan className="lk-control-resets">{resets}</PropertySpan>}
      {draw.body(group, path, rows)}
    </>,
  );
}

/** A named group: a section heading over its rows, or a framed `PropertyGroup`. */
function groupRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  group: PrefGroup,
  path: string,
  under: Rows,
): ReactNode {
  const rows = underOwnHeading(under);
  const lifted = draw.lift(group.name, draw.loosePaths(group, path));
  const actions = headingActions(
    lifted.control,
    headingResets(s, draw, drawsAny, group, path, rows),
  );
  // `as: 'section'` is a heading over the rows, unframed: the panel's motif doesn't reach it.
  if (group.as === 'section') {
    const folds = s.fold(groupKey(path), undefined, rows.grid);
    return (
      <Subpanel
        key={path}
        title={group.name}
        description={group.description}
        motif={s.resolved.motifs?.get(path)}
        disabled={!s.enabled(path)}
        actions={actions}
        {...folds}
      >
        {draw.body(group, path, rows, lifted.path)}
      </Subpanel>
    );
  }
  return (
    <PropertyGroup
      key={path}
      title={group.name}
      description={group.description}
      disabled={!s.enabled(path)}
      // A nested group is a block of rows, not a control: half of a
      // two-column grid leaves it laying its own rows out inside a cell,
      // which overlaps them.
      span
      motif={s.resolved.motifs?.get(path) ?? s.motif}
      actions={actions}
      {...s.fold(groupKey(path), undefined, rows.grid)}
    >
      {draw.body(group, path, rows, lifted.path)}
    </PropertyGroup>
  );
}

/** One node at `path`, which is either a group to recurse into or a row to draw. */
export function nodeRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  drawsAny: (path: string) => boolean,
  path: string,
  rows: Rows,
): ReactNode {
  const found = schemaNodeAt(s.resolved.group, path);
  if (!found) return null;
  if (!drawsAny(path)) return null;
  if (isPrefLeaf(found)) return leafRow(s, found, path, rows);
  if (found.as === 'bar') return barRow(s, draw, drawsAny, found, path, rows);
  if (mergesUnder(found, rows))
    return <Fragment key={path}>{draw.body(found, path, rows)}</Fragment>;
  return groupRow(s, draw, drawsAny, found, path, rows);
}

/** Leaves a `pair` joins, drawn on one row. */
export function pairedRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  items: readonly string[],
  label: string,
  rows: Rows,
): ReactNode {
  const cells = items.map((path) => {
    const leaf = schemaNodeAt(s.resolved.group, path) as PrefLeaf;
    return { path, leaf, ...bareStateAt(s, path, leaf) };
  });
  return (
    <PairedRow
      key={items[0]}
      label={label}
      cells={cells}
      shown={s.shown}
      setConfig={s.setConfig}
      draftConfig={s.draftConfig}
      cancelDraft={s.cancelDraft}
      errors={s.errors}
      layout={rows.layout}
      changed={items.some((path) => s.changed?.has(path) === true)}
      span={cells.some(({ leaf }) => bareSpans(leaf, rows.pack))}
    />
  );
}
