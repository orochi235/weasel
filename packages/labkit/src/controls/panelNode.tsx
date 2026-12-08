import { isPrefLeaf, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import { PropertyGroup, ResetControl, Subpanel } from '@weasel-js/ui/components/Properties';
import { Fragment, type ReactNode } from 'react';
import { boundAction } from '../config/boundAction';
import { drawsOwn } from '../config/drawsOwn';
import { configValueAt, schemaNodeAt } from '../config/path';
import { ControlBar } from './ControlBar';
import { ControlRow } from './ControlRow';
import type { Rows } from './controlPack';
import { bareSpans } from './fields';
import { resetCloses } from './labSource';
import { headingActions, type liftedControl } from './panelHeadings';
import type { PanelRowsSource } from './panelRows';
import { ResetGroup } from './ResetGroup';
import { controlReadingAt, rowReset } from './rowAuto';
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
      bind={(leaf) => boundAction(leaf, s.config as Record<string, unknown>, s.setConfig)}
      draft={s.draftConfig}
      cancel={s.cancelDraft}
      custom={(p, leaf) => drawsOwn(s.resolved, s.renderers, p, leaf)}
      row={(p) => draw.list(rows, draw.node(p, rows))}
      open={(inner, at) => draw.list(rows, draw.body(inner, at, rows))}
    />
  );
}

/** A named group: a section heading over its rows, or a framed `PropertyGroup`. */
function groupRow<TC extends Record<string, unknown>>(
  s: PanelScope<TC>,
  draw: PanelDraw,
  group: PrefGroup,
  path: string,
  rows: Rows,
): ReactNode {
  const lifted = draw.lift(group.name, draw.loosePaths(group, path));
  const reset = group.resettable ? (
    <ResetGroup group={group} path={path} source={s.prefs} closes={resetCloses(s, [path])} />
  ) : undefined;
  // `as: 'section'` is a heading over the rows, unframed: the panel's motif doesn't reach it.
  if (group.as === 'section') {
    const folds = s.fold(path, undefined, rows.grid);
    return (
      <Subpanel
        key={path}
        title={group.name}
        description={group.description}
        motif={s.resolved.motifs?.get(path)}
        disabled={!s.enabled(path)}
        actions={headingActions(lifted.control, reset)}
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
      actions={headingActions(lifted.control, reset)}
      {...s.fold(path, undefined, rows.grid)}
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
  if (found.as === 'bar') return barRow(s, draw, found, path, rows);
  // A group with no name contributes its rows and no chrome (core's rule for an empty
  // `PrefGroup.name`), and so does one named as the section it already sits under.
  if (found.name === '' || found.as === 'fragment' || found.name === rows.heading)
    return <Fragment key={path}>{draw.body(found, path, rows)}</Fragment>;
  return groupRow(s, draw, found, path, rows);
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
    const reset = rowReset({ ...s, path, leaf });
    return {
      path,
      leaf,
      disabled: !s.enabled(path),
      ...controlReadingAt(s, path, leaf),
      reset: reset && <ResetControl name={leaf.name} onReset={reset} />,
    };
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
