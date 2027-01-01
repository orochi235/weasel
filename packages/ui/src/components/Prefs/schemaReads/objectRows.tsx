import { Fragment, type ReactNode } from 'react';
import { isPrefLeaf, prefHeadingKey, prefSectionPath, prefTabRuns, type PrefLeaf, type PrefObject, type PrefSection } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import { Bar } from '../../Bar/Bar';
import { BarItem } from '../../Bar/line/barParts';
import { barNodeChildren, type BarNode } from '../../PrefsBar/barNodes';
import type { ControlForm } from '../../ActionButton/controlForm';
import { GroupTabs, type GroupTab } from '../pane/GroupTabs';
import { tabRunKey } from './tabRun';
import type { DataAttrs } from './hidden';

/** Where a section sits when a surface is asked to frame it. */
export interface ObjectSectionAt {
  /** The section has a name to head it with, and is no fragment. */
  labeled: boolean;
  /** Something visible sits above the section's rows, so depth can be drawn against it. */
  indent: boolean;
  /** The path the section is named by (`prefSectionPath`), which a surface asks `disabledAt` about. */
  path: string;
  /** The control of the field the section marks `heading`, left out of its rows for its heading or panel title, and
   *  the reset of a section marked `resettable`. Drawn beside the title, or ahead of the rows where there is none. */
  control?: ReactNode;
}

/** One tab of a run inside an object leaf. */
export interface ObjectTab extends GroupTab {
  section: PrefSection;
}

/**
 * The parts of an object leaf that a surface draws its own way. `Cell` is the surface's unit for one field,
 * made before anything is drawn so a run of neighbors can be seen as a run.
 */
export interface ObjectLeafParts<Cell> {
  /** The object leaf's own path, which a field's and a section's are under. */
  path: string;
  /** The leaf's children before a condition hid any, asked for only to key a strip of tabs by its run in them
   *  (`tabRunKey`). Default: the children drawn. */
  before?(): PrefObject['children'] | undefined;
  /** One field, for a row or for a bar. */
  cell(key: string, leaf: PrefLeaf, surface: ControlForm): Cell;
  /** The rows of a run of neighboring fields. */
  rows(cells: readonly Cell[]): ReactNode[];
  /** The bar cells of a run of neighboring fields. */
  barCells(cells: readonly Cell[]): BarNode[];
  /** What a section's tab holds besides its rows, ahead of them: a note, say. Default: nothing. */
  lead?(key: string, section: PrefSection): ReactNode[];
  /** A run of neighboring `tab` sections, each with the section it draws. Default: a strip that keeps its own open tab. */
  tabs?(run: readonly ObjectTab[]): ReactNode;
  /** Whether the section named `path` (`prefSectionPath`) is disabled, which dims its tab's or its bar's name. Default: never. */
  off?(path: string): boolean;
  /** Attributes for the element a bar draws for the field at `path`. Default: none. */
  barAttrs?(path: string, leaf: boolean): DataAttrs;
  /**
   * The control of field `key`, which `section` marks `heading` (`prefHeadingKey`), to draw in the section's heading
   * and not among its rows; undefined keeps it a row, as where the surface has its own renderer for it. Default: a row.
   */
  heading?(key: string, leaf: PrefLeaf, section: PrefSection): ReactNode | undefined;
  /** The reset a section marked `resettable` offers, `path` naming it (`prefSectionPath`): drawn at the end of a bar,
   *  in a tab ahead of its rows, and beside a framed section's title or ahead of its rows where it has none, with any
   *  heading control. Default: none. */
  reset?(section: PrefSection, path: string): ReactNode | undefined;
  /** A section drawn in place, with `inner` its rows: under a heading, in a panel, or as a fragment. */
  frame(key: string, section: PrefSection, inner: ReactNode[], at: ObjectSectionAt): ReactNode[];
}

type Before = () => PrefObject['children'] | undefined;

/** The members of the section `key` among `children`. */
function membersOf(children: PrefObject['children'] | undefined, key: string): PrefObject['children'] | undefined {
  const section = getOwn(children, key);
  return section === undefined || isPrefLeaf(section) ? undefined : section.members;
}

/** One child of an object leaf, before it is placed among its neighbors: `none` is a section with nothing to draw. */
type Placed<Cell> = Drawn<Cell> | { kind: 'none'; key: string; tab: boolean };

type Drawn<Cell> =
  | { kind: 'cell'; key: string; cell: Cell }
  | { kind: 'bar'; key: string; section: PrefSection; nodes: BarNode[]; nestedResets: ReactNode[]; off: boolean; reset?: ReactNode }
  | { kind: 'tab'; key: string; tab: ObjectTab }
  | { kind: 'frame'; key: string; section: PrefSection; inner: ReactNode[]; labeled: boolean; path: string; control?: ReactNode };

/** The children in order, each as it is drawn. `within` is the path a section among them is named under, and `before`
 *  answers the children before a condition hid any. */
function drawnChildren<Cell>(children: PrefObject['children'], parts: ObjectLeafParts<Cell>, within: string, before: Before): Array<Placed<Cell>> {
  const out: Array<Placed<Cell>> = [];
  for (const [key, child] of Object.entries(children)) {
    if (isPrefLeaf(child)) {
      out.push({ kind: 'cell', key, cell: parts.cell(key, child, 'row') });
      continue;
    }
    const path = prefSectionPath(within, key);
    const inside: Before = () => membersOf(before(), key);
    const none = { kind: 'none', key, tab: child.as === 'tab' } as const;
    const off = parts.off?.(path) === true;
    const reset = child.resettable ? parts.reset?.(child, path) : undefined;
    if (child.as === 'bar') {
      const nestedResets: ReactNode[] = [];
      const nodes = barNodes(child.members, parts, path, nestedResets);
      out.push(nodes.length > 0 ? { kind: 'bar', key, section: child, nodes, nestedResets, off, ...(reset == null ? {} : { reset }) } : none);
      continue;
    }
    const labeled = child.name !== '' && child.as !== 'fragment';
    if (child.as === 'tab') {
      const inner = objectRows(child.members, parts, false, path, inside);
      const content = [...(parts.lead?.(key, child) ?? []), ...(reset == null ? [] : [<Fragment key={`reset:${key}`}>{reset}</Fragment>]), ...inner];
      out.push(inner.length === 0 ? none : { kind: 'tab', key, tab: { id: key, name: child.name, section: child, content, disabled: off } });
      continue;
    }
    const { members, control: heading } = lifted(child, labeled, parts);
    const control = reset == null ? heading : <>{heading}{reset}</>;
    const inner = objectRows(members, parts, labeled, path, inside);
    out.push(inner.length === 0 && heading == null ? none : { kind: 'frame', key, section: child, inner, labeled, path, ...(control == null ? {} : { control }) });
  }
  return out;
}

/** `section`'s members less the field it marks `heading`, where the surface draws that field's control in its heading. */
function lifted<Cell>(section: PrefSection, labeled: boolean, parts: ObjectLeafParts<Cell>): { members: PrefSection['members']; control?: ReactNode } {
  const key = labeled ? prefHeadingKey(section) : undefined;
  const leaf = key === undefined ? undefined : getOwn(section.members, key);
  const control = key !== undefined && leaf !== undefined && isPrefLeaf(leaf) ? parts.heading?.(key, leaf, section) : undefined;
  if (control == null) return { members: section.members };
  const { [key!]: _, ...members } = section.members;
  return { members, control };
}

/**
 * An object leaf's children as rows, the one walk every params surface makes: fields in runs, a `bar` section as
 * one line, neighboring `tab` sections as one set of tabs, and any other section framed by the surface. A section
 * with nothing to draw is left out as `prefTabRuns` leaves it out. `within` is the path a section among them is named under: the
 * object leaf's own, or the section's that holds them; `before` answers the children as they were before a condition
 * hid any.
 */
export function objectRows<Cell>(children: PrefObject['children'], parts: ObjectLeafParts<Cell>, indent = true, within = parts.path, before: Before = () => parts.before?.()): ReactNode[] {
  const out: ReactNode[] = [];
  let pending: Cell[] = [];
  const flush = (): void => {
    if (pending.length > 0) out.push(...parts.rows(pending));
    pending = [];
  };
  const draws = (child: Placed<Cell>): child is Drawn<Cell> => child.kind !== 'none';
  const isTab = (child: Placed<Cell>): boolean => child.kind === 'tab' || (child.kind === 'none' && child.tab);
  for (const step of prefTabRuns(drawnChildren(children, parts, within, before), isTab, draws)) {
    if (step.tabs) {
      const tabs = step.tabs.map((drawn) => (drawn as Extract<Drawn<Cell>, { kind: 'tab' }>).tab);
      const key = `tabs:${tabRunKey(before(), step.first.key)}`;
      flush();
      out.push(parts.tabs ? <Fragment key={key}>{parts.tabs(tabs)}</Fragment> : <GroupTabs key={key} tabs={tabs} />);
      continue;
    }
    const drawn = step.item;
    if (drawn.kind === 'cell') {
      pending.push(drawn.cell);
      continue;
    }
    flush();
    if (drawn.kind === 'bar') {
      out.push(
        <Bar key={`bar:${drawn.key}`} framed label={drawn.section.name === '' ? undefined : drawn.section.name} overflow={drawn.section.overflow} lead={drawn.section.lead} icon={drawn.section.icon} off={drawn.off}>
          {[
            ...barNodeChildren(drawn.nodes, { cells: () => [], attrs: parts.barAttrs }),
            ...(drawn.reset == null ? [] : [<BarItem key="reset" id={`reset:${drawn.key}`}>{drawn.reset}</BarItem>]),
            ...drawn.nestedResets,
          ]}
        </Bar>,
      );
    } else if (drawn.kind === 'frame') {
      out.push(...parts.frame(drawn.key, drawn.section, drawn.inner, { labeled: drawn.labeled, indent, path: drawn.path, ...(drawn.control == null ? {} : { control: drawn.control }) }));
    }
  }
  flush();
  return out;
}

/** A section drawn as a bar: its fields on one line in their bar forms, a nested section as a run between dividers.
 *  `within` is the bar section's own path, which a nested section is named under. */
function barNodes<Cell>(members: PrefSection['members'], parts: ObjectLeafParts<Cell>, within: string, resets: ReactNode[]): BarNode[] {
  const out: BarNode[] = [];
  let pending: Cell[] = [];
  const flush = (): void => {
    if (pending.length > 0) out.push(...parts.barCells(pending));
    pending = [];
  };
  for (const [key, child] of Object.entries(members)) {
    if (isPrefLeaf(child)) {
      pending.push(parts.cell(key, child, 'bar'));
      continue;
    }
    flush();
    const path = prefSectionPath(within, key);
    const nextReset = resets.length;
    const nodes = barNodes(child.members, parts, path, resets);
    if (nodes.length === 0) continue;
    out.push({ kind: 'run', path, nodes });
    const reset = child.resettable ? parts.reset?.(child, path) : undefined;
    if (reset != null) {
      const id = `reset:${path}`;
      resets.splice(nextReset, 0, <BarItem key={id} id={id}>{reset}</BarItem>);
    }
  }
  flush();
  return out;
}
