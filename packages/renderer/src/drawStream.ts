import type { DrawCommand } from './DrawCommand';
import { dispatch, flushBatch, type DrawContext } from './draw';
import type { RenderSpan, RenderSpanStats } from './rendererTypes';
import type { GpuDevice, GpuPassDesc } from './gpu/types';
import { warnOnce } from './warnOnce';

export function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

/** Draw a frame's top-level `commands` through `ctx`, accounting each of
 *  `spans` into `spanStats`, and flush what is left staged at the end. A span
 *  reaching past the last command is cut to it, with a warning. */
export function drawStream(
  ctx: DrawContext, commands: readonly DrawCommand[], spans: readonly RenderSpan[],
  spanStats: RenderSpanStats[], counters: { drawCalls: number },
): void {
  const count = commands.length;
  // The stream's closing flush draws what the last command left staged, so it belongs to that command's span.
  const closer = spans.findIndex((span) => span.start < count && span.end >= count);
  let next = 0;
  for (let si = 0; si < spans.length; si++) {
    const span = spans[si];
    if (span.end > count) {
      warnOnce(`span-past-end:${span.id}`,
        `weasel: render span "${span.id}" ends at ${span.end}, past the frame's ${count} commands; it is cut to them`);
    }
    const end = Math.min(span.end, count);
    for (; next < Math.min(span.start, count); next++) dispatch(ctx, commands[next]);
    const drawsBefore = counters.drawCalls;
    const spanT0 = now();
    for (; next < end; next++) dispatch(ctx, commands[next]);
    if (si === closer) flushBatch(ctx);
    spanStats.push({ id: span.id, drawCalls: counters.drawCalls - drawsBefore, ms: now() - spanT0 });
  }
  for (; next < count; next++) dispatch(ctx, commands[next]);
  // The stream ended, so whatever is still staged has nothing left that
  // could merge with it.
  flushBatch(ctx);
}

/** Run `draw` in `pass`, already begun, then end the pass. A throw clears the pass's stencil first: the
 *  clips the failed draw entered still hold their bits, which a later draw there that clears nothing clips by. */
export function drawInPass(gpu: GpuDevice, pass: GpuPassDesc, draw: () => void): void {
  try {
    draw();
  } catch (err) {
    gpu.endPass();
    gpu.beginPass({ ...pass, clear: { stencil: true } });
    throw err;
  } finally {
    gpu.endPass();
  }
}
