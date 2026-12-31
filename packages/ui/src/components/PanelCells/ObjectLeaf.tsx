/**
 * An object leaf in a selection panel: the object's own fields as rows, and
 * each section of them as its `as` says.
 */
import { useContext, type ReactNode } from 'react';
import { isPrefLeaf, pairRuns, prefChildrenOf, prefDrawsAsBox, prefSectionLeaves, type PrefLeaf, type PrefObject } from '@weasel-js/prefs';
import { MotifFrame } from '../MotifFrame';
import { FORM_FRAMES } from '../Prefs/frames';
import { objectRows, type ObjectLeafParts } from '../Prefs/schemaReads/objectRows';
import type { BarNode } from '../PrefsBar/barNodes';
import { objectSectionResets, resetObjectSection } from '../Prefs/leafKinds/objectSectionReset';
import { ResetControl } from '../Properties/rowParts/ResetControl';
import { nodeLeafValue } from './model';
import { offAttrs, offTitle } from '../Prefs/pane/offTitle';
import { pathWithin, selectionAttrs } from '../Prefs/schemaReads/selection';
import { objectChildren } from '../Prefs/schemaReads/tabRun';
import { HiddenBadge, hiddenAttrs } from '../Prefs/schemaReads/hidden';
import { renderCells, type CellPair, type LeafCell, type RenderedCell } from './cells';
import { objectFieldCell, type ObjectFieldOwner } from './objectField';
import { rendererOf } from '../PrefsSource/rendererOf';
import { objectFieldRows } from './objectFieldRows';
import type { LeafContext, LeafRenderer } from './renderContext';
import { PanelMarksContext, PanelTabs, type PanelMarks } from './selection';
import s from './PanelCells.module.css';

/** The paired row of each field that shares one, by the field's full path, which is what a `pair` names, with its
 *  first field's path under `mark`, the path the object is marked under. Fields are neighbors within one run of
 *  them: a section between two ends it. */
function fieldPairs(children: PrefObject['children'], base: string, mark: string, out = new Map<string, CellPair>()): Map<string, CellPair> {
  let run: Array<readonly [string, PrefLeaf]> = [];
  const flush = (): void => {
    for (const { items, pair } of pairRuns(run, (field) => field)) {
      if (pair) for (const [path] of items) out.set(path, { ...pair, first: mark + items[0]![0].slice(base.length) });
    }
    run = [];
  };
  for (const [key, child] of Object.entries(children)) {
    if (isPrefLeaf(child)) {
      run.push([`${base}.${key}`, child]);
    } else {
      flush();
      fieldPairs(child.members, base, mark, out);
    }
  }
  flush();
  return out;
}

/**
 * Renders an object leaf: the object's own fields, as rows. A child's edit
 * commits the parent object, never the child's path — writing into a path
 * whose value is not an object yet would corrupt it.
 */
export function ObjectLeaf({
  ctx,
  renderers,
  selectionKey = '',
  markPath,
}: {
  ctx: LeafContext;
  renderers?: Record<string, LeafRenderer>;
  selectionKey?: string;
  /** The path the leaf and its fields are marked under, where that is not `ctx.path`: an alias's own key. */
  markPath?: string;
}): ReactNode {
  const pref = ctx.pref as PrefObject;
  const marks = useContext(PanelMarksContext);
  const children = prefChildrenOf(pref);

  // A value whose fields all sit under sections is titled by them — its
  // own heading would stack onto the first one and name nothing new.
  const allGrouped = Object.values(children).every((child) => !isPrefLeaf(child));

  const mark = markPath ?? ctx.path;
  const pairs = fieldPairs(children, ctx.path, mark);
  const owner: ObjectFieldOwner = { ctx, pairs, renderers, selectionKey, mark };

  const sectionOff = (path: string): boolean => (ctx.disabledAt ? ctx.disabledAt(path) : ctx.disabled === true);
  // A cell carries a hidden mark of its own where what it draws is hidden and the object leaf, whose mark covers its
  // fields, is not; a cell fused from several flags is hidden only when they all are, so it is marked by what it
  // draws rather than by its first path.
  const marked = (cell: RenderedCell): boolean => cell.hidden && ctx.hidden !== true;
  const selected: PanelMarks = { selected: marks.selected };
  const hiddenCells = new Set<string>();
  const parts: ObjectLeafParts<LeafCell> = {
    path: ctx.path,
    before: () => objectChildren(ctx),
    off: sectionOff,
    cell: (key, child, surface) => objectFieldCell(owner, key, child, surface),
    // Neighbors are drawn together, so a run of paired flags fuses in a bar as it does in a row.
    barCells: (cells) => renderCells(cells, renderers).map((cell): BarNode => {
      if (!marked(cell)) return { kind: 'cell', path: cell.key, content: cell.content };
      hiddenCells.add(cell.key);
      return { kind: 'cell', path: cell.key, content: <>{cell.content}<HiddenBadge /></> };
    }),
    rows: (cells) => objectFieldRows(cells, renderers, marks, ctx.hidden === true),
    barAttrs: (at, leaf) => (leaf ? { ...selectionAttrs(at, selected, true), ...hiddenAttrs(hiddenCells.has(at)) } : {}),
    tabs: (run) => (
      <PanelTabs
        marks={marks}
        tabs={run.map((tab) => ({
          ...tab,
          holds: prefSectionLeaves(tab.section.members).some(([key]) => pathWithin(`${mark}.${key}`, marks.lead)),
        }))}
      />
    ),
    // Named for its section, and kept a row where the panel has its own renderer for it or a pair shares it.
    heading: (key, leaf, section) => {
      const cell = objectFieldCell(owner, key, { ...leaf, name: section.name }, 'row');
      if (cell.pair || rendererOf(renderers, cell.ctx.path, leaf.kind)) return undefined;
      const drawn = renderCells([cell], renderers)[0];
      // Marked and selected under the field's own path, as a panel's own heading control is.
      return drawn && (
        <span key={`heading:${key}`} className={s.headingControl} {...selectionAttrs(drawn.key, selected, true)} {...hiddenAttrs(marked(drawn))}>
          {drawn.content}
          {marked(drawn) && <HiddenBadge />}
        </span>
      );
    },
    // A resettable section resets its fields in each target's own object, as one edit.
    reset: (section) => {
      const due = objectSectionResets(ctx, section, nodeLeafValue);
      return <ResetControl key="reset" name={section.name || 'all'} disabled={due.length === 0} onReset={() => resetObjectSection(ctx, due)} />;
    },
    // Depth is drawn only where a label marks it.
    frame: (key, section, inner, { labeled, indent, path, control }) => {
      const title = labeled && <h5 className={s.sectionTitle}>{offTitle(section.name, sectionOff(path))}</h5>;
      return [
        prefDrawsAsBox(section.as) ? (
          <MotifFrame key={`group:${key}`} motif={section.motif} fallback={FORM_FRAMES.labeled} title={labeled ? offTitle(section.name, sectionOff(path)) : undefined} inline={labeled ? control : undefined} level={5} className={s.objectPanel}
            attrs={offAttrs(sectionOff(path))}>
            <div>{!labeled && control}{inner}</div>
          </MotifFrame>
        ) : (
          <div key={`group:${key}`} className={labeled && indent ? s.objectGroup : undefined}>
            {/* The title dims itself, so the control sits beside it rather than in it, where it would dim too. */}
            {title ? (control != null ? <div className={s.sectionHead}>{title}{control}</div> : title) : control != null && <div className={s.sectionHead}>{control}</div>}
            {inner}
          </div>
        ),
      ];
    },
  };

  const rows = objectRows(children, parts, !allGrouped);
  if (rows.length === 0) return null;
  return (
    <div className={s.objectLeaf}>
      {!allGrouped && <h4 className={s.sectionTitle}>{pref.name}</h4>}
      {rows}
    </div>
  );
}
