import { clamp, type Rect, maxOf } from '@weasel-js/geom';
import {
  collapseLabelWhitespace, centeredBaseline, envFontWeight, envNumber, envFamily, envPx, mirrorRect,
  type Constraints, type FontSpec, type InlineDirection, type MeasureEnv, type Measured,
} from './measure';
import { cutPlacesIn, groupsOf, type CutGroup, type CutPlace, type RowSpan } from './cuts';
import {
  cutBarSize, cutPartMetrics, headContent, placeCutBar, listContent,
  type CutBarBox, type CutBarFace, type CutPartMetrics, type GroupHeadBox, type RowListHeadFace,
} from './rowListParts';

/** What a row list can do, which decides its semantics: nothing (`list`), select (`listbox`), or hold controls in
 *  its rows (`grid`, since an option may not contain interactive content). */
export type ListMode = 'list' | 'listbox' | 'grid';

/** What decides a row list's {@link ListMode}. */
export interface ListModeInput {
  /** Rows are selectable, one or many at once. */
  readonly selectionMode?: 'single' | 'multiple';
  /** Rows answer a press. */
  readonly activatable?: boolean;
  /** Some row holds controls of its own. */
  readonly controls?: boolean;
  /** Cuts or group heads stand between the rows, which a listbox may not own. */
  readonly split?: boolean;
}

/** A row list's mode: `grid` when a row holds controls, rows activate without selecting, or selectable rows are split
 *  into groups, else `listbox` when they select, else `list`. */
export function listMode(o: ListModeInput): ListMode {
  if (o.controls || (o.activatable && !o.selectionMode)) return 'grid';
  if (!o.selectionMode) return 'list';
  return o.split ? 'grid' : 'listbox';
}

/** The ARIA roles of a row list's container and its rows, by mode. */
export const LIST_ROLES: Readonly<Record<ListMode, { readonly container: string; readonly row: string }>> = {
  list: { container: 'list', row: 'listitem' },
  listbox: { container: 'listbox', row: 'option' },
  grid: { container: 'grid', row: 'row' },
};

/** One row as measuring reads it. The leading decoration and the trailing controls are measured by their width. */
export interface RowFace {
  readonly id: string;
  readonly label: string;
  readonly leadingWidth?: number;
  readonly trailingWidth?: number;
}

/** A row list's cuts as measuring reads them: the cuts, named as `cuts.ts` names them, and what each bar shows. */
export interface RowListCutsFace {
  readonly names: readonly string[];
  /** As `CutRules.minGroup`. Default 1. */
  readonly minGroup?: number;
  /** The cuts can be edited, so each bar draws a grip. */
  readonly editable?: boolean;
  /** The text over the cut above `group`. */
  label?(group: CutGroup): string | undefined;
  /** The cut above `group` waits on a change: its bar draws a spinner beside its label. */
  busy?(group: CutGroup): boolean;
}

/** A row list as measuring reads it. */
export interface RowListFace {
  readonly rows: readonly RowFace[];
  /** Shown in place of the rows when there are none. Default an em dash, as ui's `ItemList` shows. */
  readonly empty?: RowListHeadFace;
  /** Which way the rows run: `y` stacks them, each as wide as the list; `x` lays them in a line, each as wide as its
   *  content. Default `y`. */
  readonly axis?: 'x' | 'y';
  /** Bars between the rows, splitting them into groups. */
  readonly cuts?: RowListCutsFace;
  /** Heads each group, the first included, with what it answers. Absent, no group has a head. */
  head?(group: CutGroup): RowListHeadFace;
}

/** Space between adjacent rows: ui's `ItemList.module.css` `.list { gap: 1px }`. */
export const ROW_GAP = 1;

/** A row list's sizes in px, read from its theme. */
export interface RowListMetrics {
  readonly rowHeight: number;
  readonly padX: number;
  /** Between a row's leading decoration, its label, and its controls. */
  readonly gap: number;
  /** The empty state's inset from top and bottom. */
  readonly emptyPadY: number;
  readonly font: FontSpec;
  /** The empty state's font: {@link font} in italic, as `.empty` sets it. */
  readonly emptyFont: FontSpec;
  /** A line of text's height: the font size times `--wzl-leading-snug`, which `.list` sets. */
  readonly lineHeight: number;
  /** Its cut bars' and group heads' sizes, read from the theme the first time they are asked for. */
  readonly parts: CutPartMetrics;
}

/** The tokens a row list is sized by: the ones `ItemList.module.css` lays it out with. */
export function rowListMetrics(env: MeasureEnv): RowListMetrics {
  const size = envPx(env, '--wzl-font-size-sm');
  const font = { family: envFamily(env), size, weight: envFontWeight(env, '--wzl-font-weight-normal', 300) };
  let parts: CutPartMetrics | undefined;
  return {
    rowHeight: envPx(env, '--wzl-control-h'),
    padX: envPx(env, '--wzl-space-4'),
    gap: envPx(env, '--wzl-space-4'),
    emptyPadY: envPx(env, '--wzl-space-6'),
    font,
    emptyFont: { ...font, style: 'italic' },
    lineHeight: size * envNumber(env, '--wzl-leading-snug', 1.2),
    // Read on first use: a list with no cuts or heads needs none of their tokens.
    get parts() { return (parts ??= cutPartMetrics(env, font)); },
  };
}

/** Where one row and its parts sit, relative to the list's top left. The label fills what the leading
 *  decoration and the controls leave. */
export interface RowBox {
  readonly id: string;
  readonly rect: Rect;
  readonly leading?: Rect;
  readonly label: Rect;
  /** The label as measured, its white space collapsed: what a target draws in {@link label}. */
  readonly labelText: string;
  readonly trailing?: Rect;
}

/** Where a row list's rows, cut bars, and group heads sit, or its empty state when it has no rows. */
export interface RowListLayout {
  readonly axis: 'x' | 'y';
  /** The direction it was laid out in: `'rtl'` starts a line of rows, and each row, at the right. */
  readonly direction: InlineDirection;
  readonly rows: readonly RowBox[];
  /** In list order. */
  readonly cuts: readonly CutBarBox[];
  /** In list order. */
  readonly heads: readonly GroupHeadBox[];
  readonly empty?: Rect;
  readonly emptyLines?: readonly string[];
  readonly metrics: RowListMetrics;
}

/** One of a list's parts in the order it draws them, with its extent across the list's axis. */
type Part =
  | { readonly kind: 'row'; readonly index: number; readonly across: number; readonly along: number }
  | { readonly kind: 'cut'; readonly place: CutPlace; readonly bar: CutBarFace; readonly across: number; readonly along: number }
  | { readonly kind: 'head'; readonly group: CutGroup; readonly face: RowListHeadFace; readonly across: number; readonly along: number };

/** The list's parts in drawn order: ahead of each row the bars and heads of the groups starting there, and after the
 *  last row those of an empty last group. */
function partsOf(face: RowListFace, m: RowListMetrics, env: MeasureEnv, rowWidth: (i: number) => number): Part[] {
  const axis = face.axis ?? 'y';
  const ids = face.rows.map((r) => r.id);
  const names = face.cuts?.names ?? [];
  const rules = { minGroup: face.cuts?.minGroup ?? 1 };
  const places = cutPlacesIn(ids, names, rules);
  const groups = groupsOf(ids, names, rules);
  const along = (run: number, across: number) => (axis === 'y' ? { across: run, along: across } : { across, along: run });
  const out: Part[] = [];
  let g = 0;
  for (let gap = 0; gap <= ids.length; gap++) {
    for (; g < groups.length && (g === 0 ? 0 : places[g - 1]!.gap) === gap; g++) {
      const group = groups[g]!;
      if (g > 0) {
        const bar = { grip: face.cuts?.editable === true, label: face.cuts?.label?.(group), busy: face.cuts?.busy?.(group) === true };
        // A bar runs across the list whichever way the rows run.
        const size = cutBarSize(bar, m.parts, axis, env);
        out.push({ kind: 'cut', place: places[g - 1]!, bar, across: size.run, along: size.thickness });
      }
      if (face.head) {
        const head = face.head(group);
        const c = headContent(head, m.parts, env, Infinity);
        out.push({ kind: 'head', group, face: head, ...along(c.width + m.parts.headPadX * 2, c.height + m.parts.headPadTop) });
      }
    }
    if (gap < ids.length) out.push({ kind: 'row', index: gap, ...along(rowWidth(gap), m.rowHeight) });
  }
  return out;
}

/** `layout` in a list `width` wide that starts at the right. */
function mirroredLayout(layout: RowListLayout, width: number): RowListLayout {
  const at = (r: Rect) => mirrorRect(r, width);
  return {
    ...layout,
    direction: 'rtl',
    rows: layout.rows.map((r) => ({
      ...r, rect: at(r.rect), label: at(r.label), ...(r.leading ? { leading: at(r.leading) } : {}), ...(r.trailing ? { trailing: at(r.trailing) } : {}),
    })),
    cuts: layout.cuts.map((c) => ({
      ...c, rect: at(c.rect), lines: c.lines.map(at), ...(c.grip ? { grip: at(c.grip) } : {}), ...(c.label ? { label: at(c.label) } : {}),
      ...(c.spinner ? { spinner: at(c.spinner) } : {}),
    })),
    heads: layout.heads.map((h) => ({ ...h, rect: at(h.rect), content: at(h.content) })),
  };
}

/** A row's parts in `box`: the leading decoration and the controls at its ends, the label filling what they leave. */
function rowBoxOf(r: RowFace, labelText: string, box: Rect, m: RowListMetrics): RowBox {
  const { y, height: h } = box;
  let x = box.x + m.padX;
  const right = box.x + box.width - m.padX;
  const leading = r.leadingWidth != null ? { x, y, width: r.leadingWidth, height: h } : undefined;
  if (leading) x += r.leadingWidth! + m.gap;
  const trailing = r.trailingWidth != null
    ? { x: Math.max(x + m.gap, right - r.trailingWidth), y, width: r.trailingWidth, height: h }
    : undefined;
  const labelEnd = trailing ? trailing.x - m.gap : right;
  const label = { x, y: y + (h - m.lineHeight) / 2, width: Math.max(0, labelEnd - x), height: m.lineHeight };
  return { id: r.id, rect: box, label, labelText, ...(leading ? { leading } : {}), ...(trailing ? { trailing } : {}) };
}

/** The empty state: its message wrapped in the padded box. */
function measureEmpty(face: RowListFace, c: Constraints, env: MeasureEnv, m: RowListMetrics): Measured<RowListLayout> {
  const message = face.empty ?? '—';
  const natural = listContent(message, m.emptyFont, m.lineHeight, env, Infinity);
  const width = clamp(natural.width + m.padX * 2, c.minWidth, c.maxWidth);
  const lineWidth = Math.max(0, width - m.padX * 2);
  // Wrapped even where it fits: the wrap also drops the soft hyphens a line does not break at.
  const content = typeof message === 'string'
    ? listContent(message, m.emptyFont, m.lineHeight, env, lineWidth)
    : natural;
  const height = clamp(content.height + m.emptyPadY * 2, c.minHeight, c.maxHeight);
  const empty = { x: m.padX, y: m.emptyPadY, width: typeof message === 'string' ? lineWidth : content.width, height: content.height };
  const firstLine = content.lines?.[0];
  const baseline = firstLine === undefined
    ? height
    : m.emptyPadY + centeredBaseline(m.lineHeight, m.lineHeight, env.text(firstLine, m.emptyFont));
  return {
    width, height, baseline,
    layout: {
      axis: face.axis ?? 'y', direction: env.direction?.() ?? 'ltr', rows: [], cuts: [], heads: [], empty,
      ...(content.lines ? { emptyLines: content.lines } : {}), metrics: m,
    },
  };
}

/**
 * A row list's box, laid out as `ItemList.module.css` and `CutBar.module.css` lay it out. Along `y`, rows a control
 * height tall stack {@link ROW_GAP} apart with each group's cut bar and head ahead of it, everything as wide as the
 * widest part's content with its gaps and padding; along `x` the same parts run in a line, each as wide as its own
 * content, and the list is as tall as its tallest part. Held to `c`: a list stretched to its column passes that width
 * as both bounds. With no rows it is the empty state's line, padded. Where the env reads right to left, every part
 * starts from the right.
 */
export function measureRowList(face: RowListFace, c: Constraints, env: MeasureEnv): Measured<RowListLayout> {
  const m = rowListMetrics(env);
  if (face.rows.length === 0) return measureEmpty(face, c, env, m);
  const axis = face.axis ?? 'y';
  const labels = face.rows.map((r) => collapseLabelWhitespace(r.label));
  const extents = labels.map((label) => env.text(label, m.font));
  const side = (r: RowFace) => (r.leadingWidth != null ? r.leadingWidth + m.gap : 0)
    + (r.trailingWidth != null ? r.trailingWidth + m.gap : 0);
  const parts = partsOf(face, m, env, (i) => m.padX * 2 + side(face.rows[i]!) + extents[i]!.width);
  const gaps = (parts.length - 1) * ROW_GAP;

  // Along `y` a text head wraps at the list's width, so the width is settled first and the heads' extents after.
  const width = clamp(axis === 'y' ? maxOf(parts, (p) => p.across) : parts.reduce((s, p) => s + p.along, 0) + gaps, c.minWidth, c.maxWidth);
  const headText = (p: Extract<Part, { kind: 'head' }>) => headContent(p.face, m.parts, env, axis === 'y' ? Math.max(0, width - m.parts.headPadX * 2) : Infinity);
  const alongOf = (p: Part) => (p.kind === 'head' && axis === 'y' ? headText(p).height + m.parts.headPadTop : p.along);
  const height = clamp(axis === 'y' ? parts.reduce((s, p) => s + alongOf(p), 0) + gaps : maxOf(parts, (p) => p.across), c.minHeight, c.maxHeight);

  const rows: RowBox[] = [];
  const cuts: CutBarBox[] = [];
  const heads: GroupHeadBox[] = [];
  let at = 0;
  let baseline: number | undefined;
  for (const p of parts) {
    const along = alongOf(p);
    // A row keeps its control height across a line of rows; a bar and a head stretch across the list.
    const across = axis === 'y' ? width : p.kind === 'row' ? m.rowHeight : height;
    const rect = axis === 'y' ? { x: 0, y: at, width, height: along } : { x: at, y: 0, width: along, height: across };
    at += along + ROW_GAP;
    if (p.kind === 'row') {
      rows.push(rowBoxOf(face.rows[p.index]!, labels[p.index]!, rect, m));
      if (labels[p.index]) baseline ??= rect.y + centeredBaseline(m.rowHeight, m.lineHeight, extents[p.index]!);
    }
    else if (p.kind === 'cut') {
      const bar = placeCutBar(p.bar, m.parts, axis, env, rect);
      cuts.push({ cut: p.place.cut, slot: p.place.slot, gap: p.place.gap, rect, ...bar });
      if (axis === 'y' && bar.label && bar.labelText) {
        const font = m.parts.labelFont;
        baseline ??= bar.label.y + centeredBaseline(font.size, font.size, env.text(bar.labelText, font));
      }
    }
    else {
      const pad = m.parts;
      const content = { x: rect.x + pad.headPadX, y: rect.y + pad.headPadTop, width: Math.max(0, rect.width - pad.headPadX * 2), height: Math.max(0, rect.height - pad.headPadTop) };
      const lines = headText(p).lines;
      if (lines?.[0]) {
        const { headLineHeight, headFont } = pad;
        baseline ??= content.y + centeredBaseline(headLineHeight, headLineHeight, env.text(lines[0], headFont));
      }
      heads.push({ group: p.group, rect, content, ...(lines ? { lines } : {}) });
    }
  }
  const layout: RowListLayout = { axis, direction: 'ltr', rows, cuts, heads, metrics: m };
  return { width, height, baseline: baseline ?? height, layout: env.direction?.() === 'rtl' ? mirroredLayout(layout, width) : layout };
}

/** Index of the row under list-local `y`, or null between rows and past either end. For a list along `y`. */
export function rowAtY(layout: RowListLayout, y: number): number | null {
  const i = layout.rows.findIndex((r) => y >= r.rect.y && y < r.rect.y + r.rect.height);
  return i < 0 ? null : i;
}

const runsLeft = (layout: RowListLayout): boolean => layout.axis === 'x' && layout.direction === 'rtl';

/** Each row's extent along the list's axis, in list order: what `gapAt` reads {@link rowListAlong} of a point against.
 *  They ascend whichever way the rows run, so a line of rows running left has its extents negated. */
export function rowSpansOf(layout: RowListLayout): RowSpan[] {
  if (runsLeft(layout)) return layout.rows.map(({ rect: r }) => ({ start: -(r.x + r.width), end: -r.x }));
  return layout.rows.map(({ rect: r }) => (layout.axis === 'y' ? { start: r.y, end: r.y + r.height } : { start: r.x, end: r.x + r.width }));
}

/** Where list-local `at` is along the list's axis, on the scale of {@link rowSpansOf}. */
export function rowListAlong(layout: RowListLayout, at: { x: number; y: number }): number {
  if (layout.axis === 'y') return at.y;
  return runsLeft(layout) ? -at.x : at.x;
}
