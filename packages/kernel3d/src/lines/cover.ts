/**
 * Covering each translucent line once. A line overlaps itself where its shaft runs under its head, at a sharp turn and
 * where it crosses itself, and blending those twice darkens them. Through the stencil, each translucent line is drawn
 * twice: once to mark what it covers, then to paint where marked, clearing the mark as it paints, so a pixel the line
 * covers twice paints once. Opaque lines need none of that, and consecutive ones share a draw.
 */
import { LINE_COLOR, LINE_FLOATS, STARTS_LINE, flagsAt, runEndAt } from './pack';

/** A stretch of the packed vertices drawn as one: opaque lines in a row, or one translucent line. */
export interface LineSpan {
  /** The first vertex. */
  first: number;
  count: number;
  translucent: boolean;
}

/**
 * The spans `vertices`, as `packLines` lays them out, draw in, in order: each translucent line alone, and each row of
 * opaque lines together.
 */
export function lineSpansOf(vertices: Float32Array): LineSpan[] {
  const count = vertices.length / LINE_FLOATS;
  const spans: LineSpan[] = [];
  for (let first = 0, end = 0; first < count; first = end) {
    end = runEndAt(vertices, first);
    appendRunSpan(spans, vertices, first, end);
  }
  return spans;
}

/** Adds the run from vertex `first` to before `end` to `spans`, the spans of the runs before it. */
export function appendRunSpan(spans: LineSpan[], vertices: Float32Array, first: number, end: number): void {
  const last = spans.at(-1);
  if (last && !(flagsAt(vertices, first) & STARTS_LINE)) {
    last.count = end - last.first;
    return;
  }
  const translucent = vertices[first * LINE_FLOATS + LINE_COLOR + 3]! < 1;
  if (last && !translucent && !last.translucent) last.count = end - last.first;
  else spans.push({ first, count: end - first, translucent });
}

/** The stencil bit the pass marks a line in: weasel's renderer keeps the same bit as scratch, clear between draws. */
export const COVER_BIT = 0x01;

/** The host's stencil and color-mask state, as the pass found it. */
interface HostState {
  test: boolean;
  colorMask: [boolean, boolean, boolean, boolean];
  /** Front then back: func, ref, value mask, fail, depth fail, depth pass, write mask. */
  faces: [number[], number[]];
}

function readHost(gl: WebGL2RenderingContext): HostState {
  const p = (name: number) => gl.getParameter(name) as number;
  return {
    test: gl.isEnabled(gl.STENCIL_TEST),
    colorMask: gl.getParameter(gl.COLOR_WRITEMASK) as [boolean, boolean, boolean, boolean],
    faces: [
      [gl.STENCIL_FUNC, gl.STENCIL_REF, gl.STENCIL_VALUE_MASK, gl.STENCIL_FAIL, gl.STENCIL_PASS_DEPTH_FAIL,
        gl.STENCIL_PASS_DEPTH_PASS, gl.STENCIL_WRITEMASK].map(p),
      [gl.STENCIL_BACK_FUNC, gl.STENCIL_BACK_REF, gl.STENCIL_BACK_VALUE_MASK, gl.STENCIL_BACK_FAIL,
        gl.STENCIL_BACK_PASS_DEPTH_FAIL, gl.STENCIL_BACK_PASS_DEPTH_PASS, gl.STENCIL_BACK_WRITEMASK].map(p),
    ],
  };
}

function writeHost(gl: WebGL2RenderingContext, host: HostState): void {
  if (host.test) gl.enable(gl.STENCIL_TEST);
  else gl.disable(gl.STENCIL_TEST);
  gl.colorMask(...host.colorMask);
  host.faces.forEach(([func, ref, valueMask, fail, zfail, zpass, writeMask], i) => {
    const face = i === 0 ? gl.FRONT : gl.BACK;
    gl.stencilFuncSeparate(face, func!, ref!, valueMask!);
    gl.stencilOpSeparate(face, fail!, zfail!, zpass!);
    gl.stencilMaskSeparate(face, writeMask!);
  });
}

/**
 * Draws `spans` as triangles from the bound vertex array, each translucent span covering each pixel once where the
 * bound framebuffer has a stencil buffer. The stencil's {@link COVER_BIT} must be clear, and is left clear: an opaque
 * span runs the host's stencil test and writes, less that bit, and a translucent one is tested against that bit alone.
 * The stencil and color-mask state it changes are put back.
 */
export function drawLineSpans(gl: WebGL2RenderingContext, spans: readonly LineSpan[]): void {
  const translucent = spans.some((s) => s.translucent);
  const hostWrites = gl.isEnabled(gl.STENCIL_TEST);
  if (!(translucent || hostWrites) || !((gl.getParameter(gl.STENCIL_BITS) as number) > 0)) {
    drawEach(gl, spans);
    return;
  }
  const masks = hostWrites ? withholdCoverBit(gl) : null;
  if (translucent) drawCovered(gl, spans);
  else drawEach(gl, spans);
  if (masks) {
    gl.stencilMaskSeparate(gl.FRONT, masks[0]);
    gl.stencilMaskSeparate(gl.BACK, masks[1]);
  }
}

function drawEach(gl: WebGL2RenderingContext, spans: readonly LineSpan[]): void {
  for (const s of spans) gl.drawArrays(gl.TRIANGLES, s.first, s.count);
}

/** Takes {@link COVER_BIT} out of what the host's stencil writes, and answers its front and back masks as they were. */
function withholdCoverBit(gl: WebGL2RenderingContext): [number, number] {
  const front = gl.getParameter(gl.STENCIL_WRITEMASK) as number;
  const back = gl.getParameter(gl.STENCIL_BACK_WRITEMASK) as number;
  gl.stencilMaskSeparate(gl.FRONT, front & ~COVER_BIT);
  gl.stencilMaskSeparate(gl.BACK, back & ~COVER_BIT);
  return [front, back];
}

/** `spans` drawn in order, the translucent ones through the stencil and the rest under the state it finds set. */
function drawCovered(gl: WebGL2RenderingContext, spans: readonly LineSpan[]): void {
  const host = readHost(gl);
  let ours = false;
  for (const s of spans) {
    if (!s.translucent) {
      if (ours) writeHost(gl, host);
      ours = false;
      gl.drawArrays(gl.TRIANGLES, s.first, s.count);
      continue;
    }
    if (!ours) {
      gl.enable(gl.STENCIL_TEST);
      gl.stencilMask(COVER_BIT);
      ours = true;
    }
    gl.colorMask(false, false, false, false);
    gl.stencilFunc(gl.ALWAYS, COVER_BIT, COVER_BIT);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.drawArrays(gl.TRIANGLES, s.first, s.count);
    gl.colorMask(...host.colorMask);
    gl.stencilFunc(gl.EQUAL, COVER_BIT, COVER_BIT);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.ZERO);
    gl.drawArrays(gl.TRIANGLES, s.first, s.count);
  }
  if (ours) writeHost(gl, host);
}
