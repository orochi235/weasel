import {
  DEFAULT_TEXT_STYLE, cachedLayoutRuns, layoutRuns, verticalAlignOffset, type LaidOutRuns, type LayoutRunsOptions,
} from '@weasel-js/text';
import type { TextDrawCommand } from './DrawCommand';
import { refreshTextRuns } from './textPaints';
import { noteTextRefill, textRefillOf } from './textBounds';

/** Where a command's layout lands. */
export interface LaidOutText { laid: LaidOutRuns; dx: number; dy: number }

// Both refilled on every call, which every text command makes every frame:
// `cachedLayoutRuns` copies the options before it lays out, and both callers
// read the result before anything calls again.
const opts: LayoutRunsOptions = {
  maxWidth: 0, alignWidth: undefined, lineHeight: 0, align: 'left', direction: 'auto', tabSize: 0, justify: undefined,
};
const interrupted: LaidOutRuns = { lines: [], bounds: { width: 0, height: 0 } };
const out = { laid: null as unknown as LaidOutRuns, dx: 0, dy: 0 };

/** Refresh the resolved runs before a caller reads their paints or lays them out. */
export function refreshTextForLayout(cmd: TextDrawCommand): void {
  if (refreshTextRuns(cmd, layoutForRefresh)) noteTextRefill(cmd);
}

function layoutForRefresh(cmd: TextDrawCommand, runs: TextDrawCommand['runs']): LaidOutRuns {
  return layoutRuns(runs, layoutOptsOf(cmd));
}

/**
 * `cmd` laid out as the renderer draws it, and where its layout's top-left
 * lands: its position plus the `verticalAlign` shift. The layout is the cached
 * one, so drawing and bounding a command share it.
 *
 * Reads the faces and paint kinds registered now: a command built while one
 * loaded has its runs and `'bounds'` paints brought up to it here, so call this before
 * reading them.
 *
 * The result is overwritten by the next call: read it, don't keep it. Nor is
 * the layout kept: it is asked for as `'read'`, so the cache may give its
 * arrays to another layout once nothing files it. Pass `'keep'` to retain the
 * layout across asynchronous work, and copy the result fields first.
 */
export function laidOutText(cmd: TextDrawCommand, use: 'read' | 'keep' = 'read'): Readonly<LaidOutText> {
  let laid = interrupted;
  for (let attempt = 0; attempt < 2; attempt++) {
    refreshTextForLayout(cmd);
    const refill = textRefillOf(cmd);
    const layout = cachedLayoutRuns(cmd.runs, layoutOptsOf(cmd), use);
    if (refill === textRefillOf(cmd)) {
      laid = layout;
      break;
    }
  }
  // Applied at upload time, not baked in: a cached layout that absorbed either
  // offset would gain another one every frame and slide off the page.
  out.laid = laid;
  out.dx = cmd.x;
  out.dy = cmd.y + verticalAlignOffset(cmd.verticalAlign, cmd.height, laid.bounds.height);
  return out;
}

/** The options `cmd` lays out under, overwritten by the next call. */
export function layoutOptsOf(cmd: TextDrawCommand): Readonly<LayoutRunsOptions> {
  // Read field by field rather than through `resolveTextStyle`, which builds a
  // whole resolved style per command per frame and needs four of its fields.
  const style = cmd.style;
  opts.maxWidth = cmd.maxWidth ?? Infinity;
  opts.alignWidth = cmd.width;
  opts.lineHeight = style.lineHeight ?? DEFAULT_TEXT_STYLE.lineHeight;
  opts.align = cmd.align ?? style.align ?? DEFAULT_TEXT_STYLE.align;
  opts.direction = cmd.direction ?? style.direction ?? DEFAULT_TEXT_STYLE.direction;
  opts.tabSize = style.tabSize ?? DEFAULT_TEXT_STYLE.tabSize;
  opts.justify = cmd.justify;
  return opts;
}
