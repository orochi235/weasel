/** A gitgraph compiled to its scales and marks. */
import { maxOf, type Rect } from '@weasel-js/geom';
import { CHART_PAD as PAD, chartTitle } from '../chartTitle';
import { barMark, pointMark } from '../marks/boxes';
import { lineMark, ruleMark } from '../marks/paths';
import { boldFont, textMark } from '../marks/text';
import type { PlotMark, PlotPoint } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { seriesColor, type PlotTheme } from '../theme';
import { givenId, replayGitGraph, type GitCommit, type GitHistory } from './replay';
import { spread, stepToClear } from './spread';
import type { GitGraphData } from './types';
import { appendMarks } from '../marks/append';

/** Where a gitgraph's parts landed: each lane's place across the run, and each commit's point. */
export interface GitGraphLayout {
  history: GitHistory;
  /** Each branch's place across the run, in `history.branches` order: a y for `'LR'`, an x otherwise. */
  lanes: readonly number[];
  /** Each commit's point, in `history.commits` order. */
  points: readonly PlotPoint[];
}

const RADIUS = 6;
const GAP = 6;
const MAX_STEP = 50;
const MAX_LANE = 60;

/** A commit's tag and id widths, 0 for one it does not draw. */
interface CommitLabelWidths { tag: number; id: number }

/** The room a gitgraph's text takes: its branch names' widest (`width`) and tallest (`height`), and each commit's
 *  labels, in `history.commits` order. */
interface GitRooms {
  name: { width: number; height: number };
  labels: readonly CommitLabelWidths[];
}

/** Commits along a run `size` long after the branch names' `labelRoom`: running across, their tags and ids sit centered
 *  on them, so they are spaced to keep those on one lane apart where the run allows. */
function placeCommits(history: GitHistory, lr: boolean, size: number, labelRoom: number, labels: readonly CommitLabelWidths[]) {
  const count = Math.max(1, history.commits.length);
  if (!lr) return spread(count, MAX_STEP, size, []);
  let want = MAX_STEP;
  for (const kind of ['tag', 'id'] as const) {
    const rows = new Map(history.branches.map((b) => [b.name, [] as { slot: number; width: number }[]]));
    history.commits.forEach((c, i) => { if (labels[i]![kind] > 0) rows.get(c.branch)!.push({ slot: i, width: labels[i]![kind] }); });
    for (const row of rows.values()) want = Math.max(want, stepToClear(row, GAP));
  }
  const reaches = labels.map(({ tag, id }, slot) => { const half = Math.max(tag, id) / 2; return { slot, before: half - labelRoom, after: half }; });
  return spread(count, want, size, reaches);
}

/** Lanes across `size`: running down, the names sit centered on them and tags and ids to their left and right, so they
 *  are spaced to fit all three where the width allows. */
function placeLanes(history: GitHistory, lr: boolean, size: number, { name, labels }: GitRooms) {
  const count = Math.max(1, history.branches.length);
  if (lr) return spread(count, MAX_LANE, size, []);
  const laneIndex = new Map(history.branches.map((b, i) => [b.name, i]));
  const off = (width: number) => (width > 0 ? LABEL_OFF + width : 0);
  const reaches = history.commits.map((c, i) => ({ slot: laneIndex.get(c.branch)!, before: off(labels[i]!.tag), after: off(labels[i]!.id) }));
  return spread(count, Math.max(MAX_LANE, name.width + GAP), size, reaches);
}

/** The lanes and commit points of `history` in `box`, commits in sequence along the run after the branch names, lanes
 *  across it. */
function place(data: GitGraphData, history: GitHistory, box: Rect, rooms: GitRooms): GitGraphLayout {
  const dir = data.orientation ?? 'LR';
  const lr = dir === 'LR';
  // At most a third of the run goes to branch names, so a long one cannot push the commits out of the box.
  const labelRoom = Math.min(GAP + (lr ? rooms.name.width : rooms.name.height), (lr ? box.width : box.height) / 3);
  const along = lr ? { start: box.x + labelRoom, size: box.width - labelRoom } : { start: box.y + (dir === 'TB' ? labelRoom : 0), size: box.height - labelRoom };
  const across = lr ? { start: box.y, size: box.height } : { start: box.x, size: box.width };
  const { lead: laneLead, step: laneGap } = placeLanes(history, lr, across.size, rooms);
  const lanes = history.branches.map((_, i) => across.start + laneLead + (i + 0.5) * laneGap);
  const { lead, step } = placeCommits(history, lr, along.size, labelRoom, rooms.labels);
  const laneOf = new Map(history.branches.map((b, i) => [b.name, lanes[i]!]));
  const points = history.commits.map((c) => {
    const from = lead + (c.seq + 0.5) * step;
    const a = dir === 'BT' ? along.start + along.size - from : along.start + from;
    const x = laneOf.get(c.branch)!;
    return lr ? { x: a, y: x } : { x, y: a };
  });
  return { history, lanes, points };
}

/** The point on `lane` level with `p` along the run. */
const onLane = (lr: boolean, lane: number, p: PlotPoint): PlotPoint => (lr ? { x: p.x, y: lane } : { x: lane, y: p.y });

/** Each branch's line from its fork through its commits, and each merge and cherry-pick's link from its source. */
function lines(data: GitGraphData, layout: GitGraphLayout, lr: boolean, theme: PlotTheme): PlotMark[] {
  const { history, lanes, points } = layout;
  const at = new Map(history.commits.map((c, i) => [c.id, points[i]!]));
  const laneIndex = new Map(history.branches.map((b, i) => [b.name, i]));
  const marks: PlotMark[] = [];
  history.branches.forEach((b, i) => {
    const own = b.commits.map((id) => at.get(id)!);
    const fork = b.fork === undefined ? undefined : at.get(b.fork);
    const path = fork !== undefined && own.length > 0 ? [fork, onLane(lr, lanes[i]!, fork), ...own] : own;
    if (path.length > 1) marks.push(lineMark({ key: `branch:${i}`, points: path, color: seriesColor(theme, i), datum: { branch: b.name } }));
  });
  for (const c of history.commits) {
    const from = c.source ?? (c.parents.length > 1 ? c.parents[1] : undefined);
    if (from === undefined) continue;
    const cmd = data.commands[c.command]!;
    const source = history.commits.find((x) => x.id === from)!;
    const branch = cmd.kind === 'merge' ? cmd.branch : source.branch;
    const lane = laneIndex.get(branch)!;
    const start = at.get(from)!;
    const to = at.get(c.id)!;
    // A merge's link runs along the merged branch, crossing to it first where that branch's head is another's commit; a
    // pick's source may have commits after it on its lane, so its link goes straight across.
    const points = c.source !== undefined ? [start, to]
      : [start, ...(source.branch === branch ? [] : [onLane(lr, lanes[lane]!, start)]), onLane(lr, lanes[lane]!, to), to];
    marks.push(lineMark({
      key: `${c.source !== undefined ? 'pick' : 'merge'}:${c.command}`, points,
      color: seriesColor(theme, lane), datum: { command: c.command }, ...(c.source !== undefined ? { dash: [4, 3] } : {}),
    }));
  }
  return marks;
}

/** A commit's dot, a square to stand out, or a crossed dot for a revert. */
function commitMarks(c: GitCommit, p: PlotPoint, color: string, theme: PlotTheme): PlotMark[] {
  const key = `commit:${c.command}`;
  const datum = { command: c.command };
  if (c.type === 'HIGHLIGHT') return [barMark({ key, x: p.x - RADIUS, width: 2 * RADIUS, from: p.y - RADIUS, to: p.y + RADIUS, color, datum })];
  const dot = pointMark({ key, ...p, radius: RADIUS, color, datum });
  if (c.type !== 'REVERSE') return [dot];
  const r = RADIUS * 0.7;
  return [
    dot,
    ruleMark({ key: `${key}:cross:0`, from: { x: p.x - r, y: p.y - r }, to: { x: p.x + r, y: p.y + r }, color: theme.text, width: 2 }),
    ruleMark({ key: `${key}:cross:1`, from: { x: p.x - r, y: p.y + r }, to: { x: p.x + r, y: p.y - r }, color: theme.text, width: 2 }),
  ];
}

/** The font a commit's id is written in. */
const idFont = (theme: PlotTheme) => ({ ...theme.font, fontSize: Math.round(theme.font.fontSize * 0.85) });

/** How far a commit's id or tag stands from its center. */
const LABEL_OFF = RADIUS + 3;

/** How wide each commit's tag and id are drawn. */
const labelWidths = (data: GitGraphData, history: GitHistory, theme: PlotTheme, measure: PlotMeasure): CommitLabelWidths[] =>
  history.commits.map((c) => {
    const cmd = data.commands[c.command]!;
    const tag = cmd.kind === 'branch' || cmd.kind === 'checkout' ? undefined : cmd.tag;
    const id = givenId(cmd);
    return {
      tag: tag === undefined ? 0 : measure(tag, boldFont(theme.font)).width,
      id: id === undefined ? 0 : measure(id, idFont(theme)).width,
    };
  });

/** A commit's id where its command gave one, and its tag: below and above it running across, right and left running down. */
function commitLabels(data: GitGraphData, c: GitCommit, p: PlotPoint, lr: boolean, theme: PlotTheme, measure: PlotMeasure): PlotMark[] {
  const cmd = data.commands[c.command]!;
  const small = idFont(theme);
  const off = LABEL_OFF;
  const marks: PlotMark[] = [];
  if ((cmd.kind === 'commit' || cmd.kind === 'merge') && cmd.id !== undefined) {
    marks.push(textMark({
      key: `commit:${c.command}:id`, text: cmd.id, font: small, color: theme.text, measure,
      ...(lr ? { x: p.x, y: p.y + off, baseline: 'top' as const } : { x: p.x + off, y: p.y, anchor: 'start' as const }),
    }));
  }
  if (cmd.kind !== 'branch' && cmd.kind !== 'checkout' && cmd.tag !== undefined) {
    marks.push(textMark({
      key: `commit:${c.command}:tag`, text: cmd.tag, font: theme.font, color: theme.text, measure, bold: true, datum: { edit: 'tag', command: c.command },
      ...(lr ? { x: p.x, y: p.y - off, baseline: 'bottom' as const } : { x: p.x - off, y: p.y, anchor: 'end' as const }),
    }));
  }
  return marks;
}

/** Lays out a gitgraph in a box of `size`: its title, a lane per branch with its name, commits along it, merge links. */
export function compileGitGraph(
  data: GitGraphData, size: { width: number; height: number }, theme: PlotTheme, measure: PlotMeasure,
): { marks: PlotMark[]; layout: GitGraphLayout } {
  const { marks, top } = chartTitle(data.title, size.width, theme, measure);
  const dir = data.orientation ?? 'LR';
  const lr = dir === 'LR';
  const history = replayGitGraph(data);
  const names = history.branches.map((b) => measure(b.name, boldFont(theme.font)));
  const name = { width: Math.max(0, maxOf(names, (s) => s.width)), height: Math.max(0, maxOf(names, (s) => s.height)) };
  const box = { x: PAD, y: top, width: Math.max(1, size.width - 2 * PAD), height: Math.max(1, size.height - PAD - top) };
  const layout = place(data, history, box, { name, labels: labelWidths(data, history, theme, measure) });
  appendMarks(marks, lines(data, layout, lr, theme));
  history.commits.forEach((c, i) => {
    const lane = history.branches.findIndex((b) => b.name === c.branch);
    appendMarks(marks, commitMarks(c, layout.points[i]!, seriesColor(theme, lane), theme));
  });
  history.commits.forEach((c, i) => { appendMarks(marks, commitLabels(data, c, layout.points[i]!, lr, theme, measure)); });
  history.branches.forEach((b, i) => {
    const lane = layout.lanes[i]!;
    const at = lr ? { x: box.x, y: lane, anchor: 'start' as const }
      : { x: lane, y: dir === 'TB' ? box.y : box.y + box.height, baseline: dir === 'TB' ? 'top' as const : 'bottom' as const };
    marks.push(textMark({ key: `branch:${i}:label`, text: b.name, ...at, font: theme.font, color: seriesColor(theme, i), measure, bold: true, datum: { branch: b.name } }));
  });
  return { marks, layout };
}
