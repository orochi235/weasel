/**
 * A panel's sections, drawn: a `bar` as one line, a run of `tab` sections as
 * one strip, a `panel` in a box, and the rest as rows under their headings.
 */
import type { ReactNode } from 'react';
import { prefDrawsAsBox, prefTabRuns } from '@weasel-js/prefs';
import { Bar } from '../Bar/Bar';
import { BarItem } from '../Bar/line/barParts';
import { MotifFrame } from '../MotifFrame';
import { ResetControl } from '../Properties/rowParts/ResetControl';
import { FORM_FRAMES } from '../Prefs/frames';
import { HiddenBadge, hiddenAttrs } from '../Prefs/schemaReads/hidden';
import { offAttrs, offTitle } from '../Prefs/pane/offTitle';
import { leafRendererOf } from '../PrefsSource/rendererOf';
import { prefDrawsNoControl } from '../Prefs/leafKinds/PrefWords';
import { prefDrawsActionRow } from '../Prefs/leafKinds/registeredActions';
import { RAIL_ATTR, selectionAttrs } from '../Prefs/schemaReads/selection';
import type { RenderedCell } from './cells';
import { heldControls, LabeledRow } from './LabeledRow';
import { RowScope } from '../Properties/rowParts/rowScope';
import { isPanelSection, panelLeafKey, panelLeafPlace, panelOwnRows, panelRowsOf, type PanelRow, type PanelSection } from './model';
import { panelResets, rowCells, type PanelCellScope } from './panelCells';
import { PanelTabs, sectionHeaded, sectionHolds, sectionNamed, type PanelMarks } from './selection';
import s from './PanelCells.module.css';

/** A section with what it draws, before it is placed among its neighbors. */
interface DrawnSection {
  section: PanelSection;
  content: ReactNode;
  /** The same section split for a frame to draw: whether it is titled, what its heading holds after the name, and its rows. */
  framed?: { titled: boolean; inline: ReactNode; rows: ReactNode };
  /** Every row of the section is one a `showIf` hides, and its heading says so. */
  hidden?: boolean;
  /** Every row of the section is one a `showIf` hides, whether or not it carries the mark. */
  allHidden: boolean;
  /** The section's `enableIf` turns it off, and its title dims. */
  off?: boolean;
}

/** Whether `section`'s `enableIf` turns it off. */
const sectionOff = (section: PanelSection, scope: PanelCellScope): boolean => scope.disabled.has(section.path);

/**
 * One line of bar forms, with no heading and no row labels; a section nested in it puts its cells on the line too,
 * and a `resettable` one ends it with its reset. `hush` says a section it sits in carries the hidden mark for it.
 */
function barSection(section: PanelSection, scope: PanelCellScope, marks: PanelMarks, hush: boolean): DrawnSection | undefined {
  const cells = panelRowsOf(section).flatMap((row) => rowCells(row, scope, 'bar'));
  if (cells.length === 0) return undefined;
  const off = sectionOff(section, scope);
  const reset = sectionReset(section, scope);
  // A cell several flags share is hidden only when they all are, so it is marked by what it draws, not by its first.
  const marked = (cell: RenderedCell): boolean => !hush && cell.hidden;
  const bar = (
    <Bar framed overflow={section.overflow} lead={section.lead} icon={section.icon} off={off} label={section.name === '' ? undefined : section.name}>
      {cells.map((cell) => (
        <BarItem key={cell.key} id={cell.key} attrs={{ ...selectionAttrs(cell.key, selectedOnly(marks), true), ...hiddenAttrs(marked(cell)) }}>
          {marked(cell) ? <>{cell.content}<HiddenBadge /></> : cell.content}
        </BarItem>
      ))}
      {reset && <BarItem key="reset" id={`reset:${section.key}`}>{reset}</BarItem>}
    </Bar>
  );
  return { section, content: bar, off, allHidden: cells.every((cell) => cell.hidden) };
}

/** The reset of a row drawn without a {@link LabeledRow}, as one offers it: while a reset would change its leaves. */
function ownReset(leaves: PanelRow['leaves'], name: string, scope: PanelCellScope, disabled: boolean): ReactNode {
  const due = panelResets(leaves, scope);
  return due.length > 0 && <ResetControl name={name} disabled={disabled} onReset={() => scope.source.resetAs(due, name)} />;
}

/**
 * A `block` leaf brings its own chrome — it spans the section instead of
 * sitting in a labeled row's control cell. Under a headless section nothing
 * else names it, so it heads itself; an object leaf already renders its own
 * heading.
 */
function blockRow(row: PanelRow, control: RenderedCell, headless: boolean, marks: PanelMarks, marked: boolean, scope: PanelCellScope): ReactNode {
  const [only] = row.leaves;
  const titled = headless && only.leaf.kind !== 'object' && !prefDrawsNoControl(only.leaf) && !prefDrawsActionRow(only.leaf);
  const reset = ownReset(row.leaves, only.leaf.name, scope, control.disabled);
  const title = titled && (
    <h4 className={s.sectionTitle} title={only.leaf.description}>
      {only.leaf.name}
    </h4>
  );
  return (
    // An object leaf ends in rows of its own, each with the gap a row leaves under it.
    <div key={panelLeafKey(only)} className={only.leaf.kind === 'object' ? undefined : s.blockRow}
      {...selectionAttrs(panelLeafKey(only), marks, true)}>
      {marked && <HiddenBadge lead />}
      {title && reset ? <div className={s.sectionHead}>{title}{reset}</div> : title || reset}
      {control.content}
    </div>
  );
}

/** `marks` for an element whose hidden mark is worked out where it is drawn. */
const selectedOnly = (marks: PanelMarks): PanelMarks => ({ selected: marks.selected });

function labeledRow(row: PanelRow, controls: readonly RenderedCell[], marks: PanelMarks, marked: boolean, scope: PanelCellScope): ReactNode {
  const [first] = row.leaves;
  // A leaf whose renderer drew nothing has no control in the row, so the row's reset leaves it alone.
  const drawn = new Set(controls.flatMap((cell) => cell.drawn));
  const due = panelResets(row.leaves.filter((leaf) => drawn.has(panelLeafKey(leaf))), scope);
  // A row several leaves share is drawn for its first, and is hidden only when they all are.
  const shared = row.leaves.length > 1;
  const disabled = controls.every((cell) => cell.disabled);
  return (
    <RowScope key={panelLeafKey(first)} onReset={due.length > 0 ? () => scope.source.resetAs(due, row.label) : undefined}>
      <LabeledRow
        label={row.label}
        title={first.leaf.description}
        marked={marked}
        disabled={disabled}
        disabledReason={first.leaf.disabledReason}
        holds={false}
        attrs={{ ...selectionAttrs(panelLeafKey(first), shared ? selectedOnly(marks) : marks, true), ...(shared ? hiddenAttrs(marked) : {}) }}
      >
        {heldControls(controls, { disabled, disabledReason: first.leaf.disabledReason })}
      </LabeledRow>
    </RowScope>
  );
}

/**
 * The row of the leaf a headed section draws in its heading, named for the section. It stays a row where the panel
 * has its own renderer for it, whose control the panel knows nothing of the size of, or where a pair shares it.
 */
function headingRow(section: PanelSection, scope: PanelCellScope): PanelRow | undefined {
  if (section.heading === undefined || !sectionHeaded(section)) return undefined;
  const row = panelOwnRows(section).find((r) => r.leaves.length === 1 && panelLeafKey(r.leaves[0]!) === section.heading);
  const only = row?.leaves[0];
  if (!only || leafRendererOf(scope.renderers, panelLeafPlace(only), only.leaf.kind)) return undefined;
  return row;
}

/** A row with its controls, or a nested section as drawn: `undefined` where it draws nothing. */
type Part = { row: PanelRow; controls: RenderedCell[] } | { section: PanelSection; drawn: DrawnSection | undefined };

const partDraws = (part: Part): boolean => ('drawn' in part ? part.drawn !== undefined : part.controls.length > 0);
const partHidden = (part: Part): boolean => ('drawn' in part ? part.drawn?.allHidden === true : part.controls.every((cell) => cell.hidden));

/**
 * A section's rows and nested sections under its heading, or nothing when none of them draws. `depth` is how deep
 * it is nested. `hush` says a section it sits in carries the hidden mark for it.
 */
function rowsSection(section: PanelSection, scope: PanelCellScope, marks: PanelMarks, depth: number, hush: boolean): DrawnSection | undefined {
  const lifted = headingRow(section, scope);
  // Render controls before emitting row chrome so a null-rendering
  // leaf (custom renderer opting out) collapses its cell — and the
  // whole row / section when nothing survives. PrefsForm precedent.
  const partsOf = (hushed: boolean): Part[] => section.items
    .filter((item) => item !== lifted)
    .map((item) => isPanelSection(item) ? { section: item, drawn: drawSection(item, scope, marks, depth + 1, hushed) } : { row: item, controls: rowCells(item, scope) });
  let parts = partsOf(hush);
  const only = lifted?.leaves[0];
  const headControl = only && rowCells({ label: section.name, leaves: [{ ...only, leaf: { ...only.leaf, name: section.name } }] }, scope)[0];
  if (!parts.some(partDraws) && !headControl) return undefined;
  const headed = sectionHeaded(section);
  const off = sectionOff(section, scope);
  const title = offTitle(section.name, off);
  // A section hidden whole carries one mark, on its heading or its tab's panel; with neither each of its rows does.
  const allHidden = parts.filter(partDraws).every(partHidden) && headControl?.hidden !== false;
  const whole = !hush && (headed || section.as === 'tab') && allHidden;
  if (whole) parts = partsOf(true);
  // A tab carries a whole section's mark on its panel, so its heading carries none.
  const badged = whole && section.as !== 'tab';
  const quiet = hush || whole;
  const rowMarks: PanelMarks = quiet ? { ...marks, hidden: undefined } : marks;
  const marked = (controls: readonly RenderedCell[]): boolean => !quiet && controls.every((cell) => cell.hidden);
  const reset = sectionReset(section, scope);
  const lead = headControl && (
    <span className={s.headingControl} {...selectionAttrs(panelLeafKey(only!), rowMarks, true)}>
      {headControl.content}
      {!quiet && headControl.hidden && <HiddenBadge />}
      {ownReset(lifted!.leaves, section.name, scope, headControl.disabled)}
    </span>
  );
  const control = lead || reset ? <>{lead}{reset}</> : undefined;
  const drawnRows = placed(parts.map((part) => {
    if ('drawn' in part) return part.drawn ?? undrawn(part.section);
    const { row, controls } = part;
    if (controls.length === 0) return undrawn();
    const node = row.leaves.length === 1 && controls[0].block
      ? blockRow(row, controls[0], section.name === '', rowMarks, marked(controls), scope)
      : labeledRow(row, controls, rowMarks, marked(controls), scope);
    return { node };
  }), marks, depth + 1);
  const Heading = depth === 0 ? 'h3' : 'h5';
  const content = (
    <>
      {headed && !control && <Heading className={s.sectionTitle}>{title}{badged && <HiddenBadge />}</Heading>}
      {control && (
        // The title dims itself, so the control sits beside it rather than in it, where it would dim too.
        <div className={s.sectionHead}>
          <Heading className={s.sectionTitle}>{title}{badged && <HiddenBadge />}</Heading>
          {control}
        </div>
      )}
      {drawnRows}
    </>
  );
  const inline = whole || control ? <>{whole && <HiddenBadge />}{control}</> : undefined;
  return { section, content, hidden: whole, allHidden, off, framed: { titled: headed || Boolean(control), inline, rows: drawnRows } };
}

/** The reset in the heading of a section that says `resettable`, disabled while no leaf under it would change. */
function sectionReset(section: PanelSection, scope: PanelCellScope): ReactNode {
  if (!section.resettable) return null;
  const due = panelResets(panelRowsOf(section).flatMap((row) => row.leaves), scope);
  return <ResetControl name={section.name || 'all'} disabled={due.length === 0} onReset={() => scope.source.resetAs(due, section.name)} />;
}

/** `section` as drawn, `depth` sections deep, or `undefined` when it draws nothing. */
function drawSection(section: PanelSection, scope: PanelCellScope, marks: PanelMarks, depth: number, hush = false): DrawnSection | undefined {
  return section.as === 'bar' ? barSection(section, scope, marks, hush) : rowsSection(section, scope, marks, depth, hush);
}

/** A row already drawn, placed among the sections beside it. */
interface DrawnRow {
  node: ReactNode;
  section?: undefined;
}

/** A row or a section that draws nothing, kept in its place for a run of tabs to start at. */
interface Undrawn {
  undrawn: true;
  section: PanelSection | undefined;
}

const undrawn = (section?: PanelSection): Undrawn => ({ undrawn: true, section });

const drawsSomething = (item: DrawnSection | DrawnRow | Undrawn): item is DrawnSection | DrawnRow => !('undrawn' in item);

/**
 * Rows and sections in order, `depth` sections deep, each section `selected` can name carrying its key: a run of
 * `tab` sections as one strip, a `panel` in a box, the rest under their headings. What draws nothing is left out.
 */
function placed(items: ReadonlyArray<DrawnSection | DrawnRow | Undrawn>, marks: PanelMarks, depth: number): ReactNode[] {
  const { lead, asked } = marks;
  const out: ReactNode[] = [];
  for (const step of prefTabRuns(items, (drawn) => drawn.section?.as === 'tab', drawsSomething)) {
    if (step.tabs) {
      // Two tabs can hold one resolved mark (an alias's field and its target's); the one holding it as asked opens.
      const sections = step.tabs.map((drawn) => (drawn as DrawnSection).section);
      const by = sections.some((at) => sectionHolds(at, asked)) ? asked : lead;
      const run = step.tabs.map((drawn) => {
        const { section: at, content, off, hidden } = drawn as DrawnSection;
        // An open tab says so with `data-selected` of its own, so a tab is pressed as a rail entry is and the mark is its panel's.
        const [attrs, panelAttrs] = [{ [RAIL_ATTR]: at.key }, { ...selectionAttrs(at.key, selectedOnly(marks)), ...hiddenAttrs(hidden === true) }];
        const shown = hidden ? <><HiddenBadge lead />{content}</> : content;
        return { id: at.key, name: at.name, content: shown, holds: sectionHolds(at, by), attrs, panelAttrs, disabled: off };
      });
      out.push(<PanelTabs key={`tabs:${step.first.section!.run ?? step.first.section!.key}`} className={depth === 0 ? s.section : undefined} tabs={run} marks={marks} />);
      continue;
    }
    if (step.item.section === undefined) {
      out.push(step.item.node);
      continue;
    }
    const { section, content, hidden, off, framed } = step.item;
    const attrs = { ...(sectionNamed(section) ? selectionAttrs(section.key, selectedOnly(marks)) : {}), ...hiddenAttrs(hidden === true) };
    const key = `section:${section.key}`;
    if (prefDrawsAsBox(section.as) && framed) {
      out.push(
        <MotifFrame
          key={key}
          motif={section.motif}
          fallback={FORM_FRAMES.labeled}
          // The title dims and the frame keeps `data-disabled`, but no `disabled`: its scope would disable a switch row in the body. Each row disables itself.
          title={framed.titled ? offTitle(section.name, off === true) : undefined}
          inline={framed.inline}
          level={depth === 0 ? 3 : 5}
          className={s.sectionPanel}
          attrs={{ ...attrs, ...offAttrs(off === true) }}
        >
          {/* One item for the well's column, so its gap falls under the heading and not between rows. */}
          <div>{framed.rows}</div>
        </MotifFrame>,
      );
    } else if (depth === 0) {
      out.push(<section key={key} className={s.section} {...attrs}>{content}</section>);
    } else {
      // Depth is drawn only where a heading marks it, as an object leaf draws it.
      out.push(<div key={key} className={sectionHeaded(section) ? s.objectGroup : undefined} {...attrs}>{content}</div>);
    }
  }
  return out;
}

/** Every section of a panel that has something to draw, in order. */
export function panelSections(sections: readonly PanelSection[], scope: PanelCellScope, marks: PanelMarks): ReactNode[] {
  return placed(sections.map((section) => drawSection(section, scope, marks, 0) ?? undrawn(section)), marks, 0);
}
