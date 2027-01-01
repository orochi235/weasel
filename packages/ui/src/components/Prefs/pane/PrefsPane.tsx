import { Fragment, useCallback, type ReactNode, type RefObject } from 'react';
import { isPrefLeaf, prefDrawsAsBox, prefTabRuns, prefReader, type PrefAlias, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { MotifFrame } from '../../MotifFrame';
import { FORM_FRAMES, headingInline } from '../frames';
import { offAttrs } from './offTitle';
import { groupHeading, groupOff } from './groupHeading';
import { GroupTabs } from './GroupTabs';
import { Bar, type BarOrientation } from '../../Bar/Bar';
import { BarItem, type BarAttrs } from '../../Bar/line/barParts';
import { barLeafAt, barNodeChildren, groupBarNodes, shownBarNodes, type BarCell, type BarLeafNode } from '../../PrefsBar/barNodes';
import { PrefRow, prefRenderContext, renderPrefControl, shownLeaf, type WalkCtx } from '../row/PrefsRow';
import { HiddenBadge, hiddenAttrs, marksHidden } from '../schemaReads/hidden';
import { aliasOfNothing } from '../leafKinds/PrefWords';
import { fragmentMarkAttrs, pathWithin, selectionAttrs, tabAttrs, useHeldTab } from '../schemaReads/selection';
import { groupReset } from '../row/reset';
import { markScrollbar } from './scrollbar';
import { useAttachRef } from '../../../useAttachRef';
import { splitMarks } from '../split/SplitRow';
import { trackStuckHeading } from './stuckHeading';
import { Described, noteText } from '../row/RowNote';
import { placeAttrs } from '../form/useFormNotes';
import { groupChildren, tabRunKey } from '../schemaReads/tabRun';
import s from '../Prefs.module.css';
import f from '../fragment.module.css';

/** Props for {@link PrefsPane}. */
export interface PrefsPaneProps {
  ctx: WalkCtx;
  /** The open group, or a synthetic one holding the root's loose leaves. */
  group: PrefGroup;
  /** Dotted path of `group`. Empty for the loose-leaf pane. */
  path: string;
  /** The pane's scroll container, which the rail scrolls back to the top when a page opens. */
  scrollRef: RefObject<HTMLDivElement | null>;
  /** Which page this is. Rows start fresh when it changes, so one page's row state (a half-typed entry) never
   *  shows on another whose row has the same key. Default `path`; an owner whose `path` moves while the page
   *  stays the same one, as under a drag, names the page itself. */
  pageKey?: string;
  /** `group` as its schema has it before the form's conditions hide anything. The pane cuts its rows where this
   *  does, so a row keeps its element while a condition hides a group beside it. Default `group`. */
  schemaGroup?: PrefGroup;
  className?: string;
}

type Entry = [key: string, child: PrefLeaf | PrefGroup];

const join = (path: string, key: string): string => (path === '' ? key : `${path}.${key}`);

/**
 * One rail page's settings: the group's leaves and nested groups in schema order,
 * each group drawn as its `as` says.
 *
 * Nothing here draws a panel unless a group asks for one. The rail is the
 * layout's structure, and a card inside a dialog that already has a border
 * only restates it — the columns layout's sunken panels are what this is the
 * alternative to.
 */
export function PrefsPane(props: PrefsPaneProps) {
  const { ctx, group, path, scrollRef, pageKey = path, schemaGroup, className } = props;
  const head = groupHeading(ctx, group, path);
  // Whatever hides it, a page is drawn apart from what it sits in, so it carries the mark itself.
  const marked = ctx.hidden?.has(path) === true;
  const mark = useAttachRef(markScrollbar);
  const paneRef = useCallback((el: HTMLDivElement | null) => {
    scrollRef.current = el;
    mark(el);
  }, [scrollRef, mark]);

  return (
    // A hidden page is marked whole: its heading and its rows share no element but this one.
    <div className={[s.pane, className].filter(Boolean).join(' ')} ref={paneRef} data-pref-into={path} data-pref-scroll="" {...hiddenAttrs(marked)}>
      <div className={s.paneHead} {...selectionAttrs(path, { selected: ctx.selected })}>
        <h3 className={[s.paneTitle, head.className].filter(Boolean).join(' ')}>{head.name}{marked && <HiddenBadge />}{head.control}</h3>
        {group.description && (
          <p className={s.paneDesc}>{group.description}</p>
        )}
      </div>
      <Fragment key={pageKey}>
        {paneRuns(head.entries, schemaGroup).flatMap<ReactNode>((run) =>
          run.rows
            ? [<div key={run.key} className={s.rows}>{paneChildren(ctx, run.entries, path, 0)}</div>]
            : paneChildren(ctx, run.entries, path, 0))}
      </Fragment>
    </div>
  );
}

const drawsAsRow = (child: PrefLeaf | PrefGroup): boolean => isPrefLeaf(child) || child.as === 'fragment';

/** A page's children in schema order, cut where rows give way to a group that draws a block of its own or back.
 *  A fragment's rows are rows among the leaves'. A run of rows is cut and keyed by the block before it in `schema`,
 *  the page before its conditions, so its rows keep their element while a condition shows or hides a leaf or a
 *  group anywhere on the page. A row `schema` lacks, as one a drop brings, goes by the block drawn before it. */
function paneRuns(entries: readonly Entry[], schema?: PrefGroup): Array<{ rows: boolean; key: string; entries: Entry[] }> {
  const blockBefore = new Map<string, string>();
  let before = '';
  for (const [key, child] of Object.entries(schema?.children ?? {})) {
    if (drawsAsRow(child)) blockBefore.set(key, before);
    else before = key;
  }
  const runs: Array<{ rows: boolean; key: string; after: string; entries: Entry[] }> = [];
  const keys = new Set<string>();
  before = '';
  for (const entry of entries) {
    const rows = drawsAsRow(entry[1]);
    const after = rows ? blockBefore.get(entry[0]) ?? before : '';
    const last = runs.at(-1);
    if (last?.rows === rows && last.after === after) last.entries.push(entry);
    else {
      let key = `rows after ${after}`;
      for (let n = 2; keys.has(key); n++) key = `rows after ${after} (${n})`;
      keys.add(key);
      runs.push({ rows, key, after, entries: [entry] });
    }
    if (!rows) before = entry[0];
  }
  return runs;
}

/** Whether `child` has a row to draw: it is a leaf the form draws, or a group holding one. */
function paneDraws(ctx: WalkCtx, child: PrefLeaf | PrefGroup): boolean {
  if (isPrefLeaf(child)) return child.hidden !== true || ctx.showHidden === true;
  return ctx.keepEmpty === true || Object.values(child.children).some((inner) => paneDraws(ctx, inner));
}

/**
 * A group's children in schema order: a row per leaf, and each group as its `as` says, a run of tabs as one strip.
 * A group with no row to draw is left out, as `prefTabRuns` leaves it out.
 * `box` draws a group that asks for a panel or says nothing; without it such a group is a bordered panel when it
 * asks for one and a headed section otherwise. `marking` is whether a selected fragment holds these children with no
 * box between: a fragment among them then marks its rows as well.
 */
export function paneChildren(
  ctx: WalkCtx, entries: readonly Entry[], path: string, depth: number,
  box?: (key: string, group: PrefGroup, path: string) => ReactNode, marking = false,
): ReactNode[] {
  const out: ReactNode[] = [];
  const strips = new Set<string>();
  for (const step of prefTabRuns(entries, ([, c]) => !isPrefLeaf(c) && c.as === 'tab', ([, c]) => isPrefLeaf(c) || paneDraws(ctx, c))) {
    if (step.tabs) {
      const tabs = step.tabs.map(([k, c]): [string, PrefGroup] => [join(path, k), c as PrefGroup]);
      const run = tabRunKey(groupChildren(ctx.unconditioned, path), step.first[0]);
      // A drop can part one run in two.
      let strip = run;
      for (let n = 2; strips.has(strip); n++) strip = `${run} (${n})`;
      strips.add(strip);
      out.push(<PaneTabs key={strip} ctx={ctx} tabs={tabs} depth={depth} box={box} />);
      continue;
    }
    const [key, child] = step.item;
    const p = join(path, key);
    if (isPrefLeaf(child)) {
      out.push(<PrefRow key={key} ctx={ctx} path={p} pref={child} />);
    } else if (child.as === 'fragment') {
      // No box of its own (`display: contents`): its rows take their places in the rows around them, and each
      // carries the mark a hidden fragment has no box for.
      const inner = marksHidden(ctx.hidden, p) ? { ...ctx, hidden: new Set([...ctx.hidden!].filter((at) => at !== p)) } : ctx;
      const attrs = selectionAttrs(p, { selected: ctx.selected });
      const marks = marking || attrs['data-selected'] !== undefined;
      out.push(
        <div key={key} className={f.fragment} data-pref-fragment="" {...attrs} {...fragmentMarkAttrs(marks)}>
          {paneChildren(inner, Object.entries(child.children), p, depth, box, marks)}
        </div>,
      );
    } else if (child.as === 'bar') {
      out.push(<PaneBar key={key} ctx={ctx} group={child} path={p} depth={depth} />);
    } else if (child.as === 'section') {
      out.push(<PaneSection key={key} ctx={ctx} group={child} path={p} depth={Math.max(depth, box ? 1 : 0)} box={box} />);
    } else if (box) {
      out.push(box(key, child, p));
    } else if (prefDrawsAsBox(child.as)) {
      out.push(<PanePanel key={key} ctx={ctx} group={child} path={p} depth={depth} />);
    } else {
      out.push(<PaneSection key={key} ctx={ctx} group={child} path={p} depth={depth} />);
    }
  }
  return out;
}

/** A nested group inside a pane. A section inside another indents. */
function PaneSection({ ctx, group, path, depth, box }: {
  ctx: WalkCtx;
  group: PrefGroup;
  path: string;
  depth: number;
  box?: (key: string, group: PrefGroup, path: string) => ReactNode;
}) {
  const Heading = depth === 0 ? 'h4' : 'h5';
  const head = groupHeading(ctx, group, path);
  const stuck = useAttachRef(trackStuckHeading);
  return (
    <section
      className={depth === 0 ? s.paneSection : s.paneSubsection}
      {...selectionAttrs(path, ctx)}
      aria-label={group.name}
    >
      <Heading className={[depth === 0 ? s.sectionTitle : s.subsectionTitle, head.className].filter(Boolean).join(' ')} data-pref-sticky={depth === 0 ? '' : undefined} ref={depth === 0 ? stuck : undefined}>
        {head.name}
        {marksHidden(ctx.hidden, path) && <HiddenBadge />}
        {head.control}
      </Heading>
      {group.description && (
        <p className={s.paneDesc}>{group.description}</p>
      )}
      <div className={s.rows}>{paneChildren(ctx, head.entries, path, depth + 1, box)}</div>
    </section>
  );
}

/**
 * A group drawn as a bar: its leaves in their bar forms on one line, with no
 * heading. A page, tab, or panel inside it opens from a button, as the form
 * would draw it.
 */
export function PaneBar({ ctx, group, path, depth, orientation }: {
  ctx: WalkCtx;
  group: PrefGroup;
  path: string;
  depth: number;
  orientation?: BarOrientation;
}) {
  // The leaf an alias shows stands in its place, so the bar names its cell and its popover for that leaf.
  const shown = (node: BarLeafNode): BarLeafNode => {
    const drawn = shownLeaf(ctx, node.leaf, node.path);
    return drawn?.at === undefined ? node : { path: node.path, at: drawn.at, leaf: drawn.pref };
  };
  // A menu has no mixed check, so a mixed path reads as holding nothing, as `PrefsBar`'s does.
  let read: ReturnType<typeof prefReader> | undefined;
  const menu = {
    values: (at: string) => (ctx.mixed?.has(at) ? undefined : (read ??= prefReader(ctx.source.schema, ctx.values, ctx.source.over))(at)),
    onChange: ctx.onChange,
    over: ctx.source.over,
    disabledAt: (at: string) => ctx.disabled?.has(at) === true,
  };
  const nodes = shownBarNodes(groupBarNodes(group, path, (inner, at) => (
        <div className={s.rows}>{tabReset(ctx, inner, at)}{paneChildren(ctx, Object.entries(inner.children), at, depth + 1)}</div>
      ), menu,
      (_, node) => !isPrefLeaf(node) || node.hidden !== true || ctx.showHidden === true, (inner, at) => groupReset(ctx, inner, at)), shown);
  const cells = (leaves: readonly BarLeafNode[]): BarCell[] => ctx.leaves ? ctx.leaves.cells(leaves) :
        leaves.flatMap(({ path: own, leaf, at }): Array<{ path: string; content: ReactNode }> => {
          // An alias still here shows nothing, or is a renderer's to draw.
          const drawn = at === undefined ? shownLeaf(ctx, leaf, own) : { pref: leaf, at };
          // A wiring fault, shown where it sits as a row shows it.
          if (!drawn) return [{ path: own, content: <span className={s.unrenderable}>{aliasOfNothing(leaf as PrefAlias)}</span> }];
          const { renderCtx } = prefRenderContext(ctx, own, drawn.pref, drawn.at);
          const content = renderPrefControl(renderCtx, ctx.renderers, undefined, 'bar');
          if (content == null) return [];
          const marks = splitMarks(ctx.split, renderCtx, drawn.at !== undefined);
          const note = ctx.notes?.at(renderCtx.path, drawn.pref, renderCtx.value);
          const control = note ? <Described text={note.text} within="[data-pref-leaf]">{content}</Described> : content;
          return [{ path: own, content: marks || marksHidden(ctx.hidden, own) ? <>{control}{marks}{marksHidden(ctx.hidden, own) && <HiddenBadge />}</> : control }];
        });
  // A cell has no room for its note, so it takes its place's marks, and the note as its tooltip.
  const noteAttrs = (at: string): BarAttrs => {
    const leaf = ctx.notes && barLeafAt(nodes, at);
    if (!leaf) return {};
    const note = ctx.notes!.at(leaf.at ?? at, leaf.leaf, prefRenderContext(ctx, at, leaf.leaf, leaf.at).renderCtx.value);
    return { ...placeAttrs(note), title: noteText(note) || undefined };
  };
  const reset = groupReset(ctx, group, path);
  return (
    <Bar
      framed
      orientation={orientation}
      overflow={ctx.droppable ? undefined : group.overflow}
      lead={group.lead}
      icon={group.icon}
      off={groupOff(ctx, path)}
      rootAttrs={{ ...selectionAttrs(path, ctx), 'data-pref-bar': '' }}
      label={group.name === '' ? undefined : group.name}
    >
      {barNodeChildren(nodes, { cells, attrs: (at, leaf) => ({ ...selectionAttrs(at, ctx, leaf), ...(leaf ? noteAttrs(at) : {}) }) })}
      {reset && <BarItem id={`${path}:reset`}>{reset}</BarItem>}
    </Bar>
  );
}

/** A group drawn as a bordered box under its name. */
function PanePanel({ ctx, group, path, depth }: {
  ctx: WalkCtx;
  group: PrefGroup;
  path: string;
  depth: number;
}) {
  const marked = marksHidden(ctx.hidden, path);
  const head = groupHeading(ctx, group, path);
  const named = group.name !== '';
  return (
    <MotifFrame
      motif={group.motif}
      fallback={FORM_FRAMES.box}
      role="region"
      // The title dims and the frame keeps `data-disabled`, but no `disabled`: its scope would disable a switch row in the body. Each row disables itself.
      title={named ? head.name : undefined}
      inline={named ? headingInline(marked, head.control) : undefined}
      note={group.description || undefined}
      level={depth === 0 ? 4 : 5}
      className={s.panePanel}
      attrs={{ ...selectionAttrs(path, ctx), ...offAttrs(head.off) }}
    >
      {!named && marked && <HiddenBadge lead />}
      {!named && head.control && <div className={s.tabReset}>{head.control}</div>}
      <div className={s.rows}>{paneChildren(ctx, head.entries, path, depth + 1)}</div>
    </MotifFrame>
  );
}

/** The reset of a `resettable` tab, over its rows. */
function tabReset(ctx: WalkCtx, group: PrefGroup, path: string): ReactNode {
  const reset = groupReset(ctx, group, path);
  return reset && <div className={s.tabReset}>{reset}</div>;
}

/** Neighboring `tab` groups: one strip of their names, and the rows of the one picked. */
function PaneTabs({ ctx, tabs, depth, box }: {
  ctx: WalkCtx;
  tabs: ReadonlyArray<[path: string, group: PrefGroup]>;
  depth: number;
  box?: (key: string, group: PrefGroup, path: string) => ReactNode;
}) {
  const ids = tabs.map(([p]) => p);
  const [open, setPicked] = useHeldTab(ids, ids.find((p) => pathWithin(p, ctx.lead)), ctx.lead);
  return (
    <GroupTabs
      className={s.paneTabs}
      picked={open}
      onPick={setPicked}
      tabs={tabs.map(([p, g]) => ({
        id: p,
        name: g.name,
        disabled: groupOff(ctx, p),
        attrs: tabAttrs(p, ctx, p === open),
        panelAttrs: selectionAttrs(p, ctx),
        content: (
          <>
            {marksHidden(ctx.hidden, p) && <HiddenBadge lead />}
            {g.description && <p className={s.paneDesc}>{g.description}</p>}
            {tabReset(ctx, g, p)}
            <div className={s.rows}>{paneChildren(ctx, Object.entries(g.children), p, depth + 1, box)}</div>
          </>
        ),
      }))}
    />
  );
}
