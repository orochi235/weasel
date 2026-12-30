import { trimCutBands, type CutBand } from './trimCutBands';
import { trimSeam } from '../draw/clippedTrim';
import { meshBatching } from '../draw/batch';
/**
 * A trimmed stroke clipped from its cached ribbon in the shader, against the
 * same stroke rebuilt trimmed on the CPU. On a straight edge both end on the
 * same line square to it, but the two are cut into different triangles, and
 * the rasterizer holds no vertex exactly, so a pixel center or sample within
 * its snapping distance of the edge of what either covers can go the other way.
 * An edge with triangles on both sides moves no coverage. On a curve the rebuilt run ends on the curve and the clipped
 * one on the chord beside it, so pixels beside the chord a cut lands on may
 * differ too. Nothing else may.
 */
import { expect, it } from 'vitest';
import { countPathAnchors, mat3, pathContainsPoint, pathDistanceToPoint, pathFromD, lengthAtCurve, pathLengthTable, pointAtLength, polylineFromPoints, type Affine, type Path } from '@weasel-js/geom';
import type { Mesh } from '@weasel-js/geom/tessellate';
import { clipRibbon, clipWindow, ribbonAligns, strokeMetricOf, tessellateStroke, trimSpan, type StrokeMetric } from '@weasel-js/stroke';
import { resolveStrokeLengths } from '../strokeLengths';
import { coverageEdges, type ConvexPolygon } from './coverageEdges';
import { trimRibbonPolygons } from './trimRibbonPolygons';
import { stencilledEvenOdd } from './stencilledEvenOdd';
import { watchDraws } from './watchDraws';
import type { CommandPaint, CommandStroke, StrokeTrim } from '@weasel-js/paint';
import { WeaselRenderer } from '@weasel-js/renderer';
import type { DrawCommand } from '../DrawCommand';
import { glProgramHandle } from '../gpu/webgl/GlProgram';
import { rendererParts } from '../rendererParts';

const W = 200;
const H = 160;
const TOLERANCE = 0.25;

interface Frame {
  px: Uint8Array;
  /** How many of the trimmed-ribbon programs drew: selected when a call drew something, not only selected. */
  programs: number;
  /** How many retained groups the frame composited from the pixels an earlier one left. */
  reused: number;
  /** How many draws marked an even-odd fill's parity in the stencil. */
  parityMarks: number;
  earlierDraws: readonly { programs: number; parityMarks: number }[];
}

/** `commands` as the last of `frames` renders of them leaves the canvas. With `clip`, no run takes a ribbon past the
 *  smallest cap, vertex-colored ones included, which are otherwise tessellated wherever some run could. */
export function paint(commands: DrawCommand[], antialias: boolean, clip: boolean, frames = 1): Frame {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { stencil: true, preserveDrawingBuffer: true, antialias });
  if (!gl) throw new Error('trim comparison: the browser gave no WebGL2 context');
  try {
    if (antialias) expect(gl.getParameter(gl.SAMPLES), 'drawing buffer sample count').toBeGreaterThan(1);
    const r = new WeaselRenderer({ gl, width: W, height: H, dpr: 1, flattenTolerance: TOLERANCE });
    const { maxVerticesInRun } = meshBatching;
    if (clip) meshBatching.maxVerticesInRun = meshBatching.maxVertices;
    try {
      const variants = rendererParts(r).batchVariants;
      if (!clip) Object.defineProperty(variants, 'trimClip', { value: false });
      const programs = [false, true].map((colored) => glProgramHandle(variants.trimmedRibbon(colored)));
      const earlierDraws = [];
      let draws = { programs: 0, parityMarks: 0 };
      for (let i = 0; i < frames; i++) {
        const drawn = watchDraws(gl, programs);
        try {
          r.render(commands);
        } finally {
          drawn.stop();
        }
        draws = { programs: drawn.programs.size, parityMarks: drawn.parityMarks };
        if (i < frames - 1) earlierDraws.push(draws);
      }
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { px, ...draws, earlierDraws, reused: r.lastFrameStats().retained.composited };
    } finally {
      meshBatching.maxVerticesInRun = maxVerticesInRun;
      r.dispose();
    }
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** The stroke alone: with nothing staged before it, any ribbon past the batch's smallest cap clips. */
export function frame(path: Path, stroke: CommandStroke): DrawCommand[] {
  return [{ kind: 'path', path, stroke }];
}

export const zigzag = polylineFromPoints(Array.from({ length: 41 }, (_, k) => ({ x: 10.3 + k * 4.47, y: k % 2 ? 40.2 : 112.6 })));
const SHAPES: [string, Path, boolean][] = [
  ['a zigzag', zigzag, false],
  ['a closed star', pathFromD('M 100 8 L 118.2 58.9 L 172.4 59.2 L 129.3 91.8 L 145.1 146.7 L 100 115.4 L 54.9 146.7 L 70.7 91.8 L 27.6 59.2 L 81.8 58.9 Z'), false],
  ['a curve', pathFromD('M 12 140 C 40 -20 90 -20 100 80 S 170 180 190 20'), true],
];

export const TRIMS: StrokeTrim[] = [{ end: 0.23 }, { start: 0.31, end: 0.67 }, { start: 0.58 }, { start: 0.04, end: 0.96 }, {}];

/** Where each cut a trim makes lands on the path. */
export function cutsOf(path: Path, trim: StrokeTrim): { x: number; y: number }[] {
  const span = trimSpan(path, trim);
  if (!span) return [];
  const table = pathLengthTable(path);
  return [span.from, span.to].flatMap((at) => {
    const length = lengthAtCurve(table, at);
    if (length <= table.runStart[at.run] || length >= table.runStart[at.run + 1]) return [];
    const { point: [x, y] } = pointAtLength(table, length);
    return [{ x: x + (table.origin?.x ?? 0), y: y + (table.origin?.y ?? 0) }];
  });
}

function trianglesOf(mesh: Mesh | null | undefined): ConvexPolygon[] {
  const out: ConvexPolygon[] = [];
  if (!mesh) return out;
  const { vertices: v, indices, origin } = mesh;
  const ox = origin?.x ?? 0, oy = origin?.y ?? 0;
  for (let t = 0; t < indices.length; t += 3) {
    out.push(Array.from(indices.subarray(t, t + 3)).flatMap((i) => [v[i * 2] + ox, v[i * 2 + 1] + oy]));
  }
  return out;
}

function comparisonRibbon(path: Path, stroke: Parameters<typeof clipRibbon>[1], opts: Parameters<typeof clipRibbon>[2]) {
  if ((stroke.align ?? 'center') !== 'center' && !ribbonAligns(path, stroke, opts?.metric)) {
    throw new Error('trim comparison requires a stroke that the renderer can trim in its ribbon shader');
  }
  return clipRibbon(path, stroke, opts);
}

/** The edges of what each build of `stroke` along `path` covers, as x0, y0, x1, y1, on
 *  screen under `view`, built in `metric` where one is given. Accepts strokes the renderer can clip in its ribbon shader. */
export function edgesOf(
  path: Path, stroke: CommandStroke, insets: { start?: number; end?: number } = {},
  metric?: StrokeMetric, view: Affine = [1, 0, 0, 1, 0, 0], seam?: number,
): number[] {
  const resolved = resolveStrokeLengths(mat3.fromAffine(view), { kind: 'path', path, stroke });
  const { paint: _paint, trim, ...untrimmed } = resolved.cmd.stroke;
  const opts = { flattenTolerance: TOLERANCE, startInset: insets.start, endInset: insets.end, metric: metric ?? resolved.spaces.ribbon?.metric };
  const ribbon = comparisonRibbon(path, untrimmed, opts);
  const window = clipWindow(ribbon, path, trim, seam ?? trimSeam(mat3.fromAffine(view), opts.metric !== undefined, { x: 1, y: 1 }));
  const rebuilt = trianglesOf(tessellateStroke(path, { ...untrimmed, trim }, opts));
  const clipped = window ? [...trimRibbonPolygons(ribbon, window.ranges), ...trianglesOf(window.ends)] : [];
  const [a, b, c, d, e, f] = view;
  const onScreen = (points: ConvexPolygon): ConvexPolygon =>
    points.map((_, i) => (i % 2 ? b * points[i - 1] + d * points[i] + f : a * points[i] + c * points[i + 1] + e));
  return [rebuilt, clipped].flatMap((build) => coverageEdges(build.map(onScreen)));
}

function bandsOf(path: Path, stroke: CommandStroke, trim: StrokeTrim, view: Affine = [1, 0, 0, 1, 0, 0]): CutBand[] {
  const { cmd, spaces } = resolveStrokeLengths(mat3.fromAffine(view), { kind: 'path', path, stroke });
  const ribbon = comparisonRibbon(path, cmd.stroke, { flattenTolerance: TOLERANCE, metric: spaces.ribbon?.metric });
  return trimCutBands(path, trim, ribbon, view);
}

function fromEdges(edges: number[], x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i < edges.length; i += 4) {
    const ax = edges[i], ay = edges[i + 1], dx = edges[i + 2] - ax, dy = edges[i + 3] - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return best;
}

/** Pixels where `a` and `b` differ by more than `tolerance` in a channel, other than within `near` of one of `edges`,
 *  or within a curved cut end’s outline band, as "x,y". */
export function offCuts(
  a: Uint8Array, b: Uint8Array, cuts: CutBand[], edges: number[], near: number,
  tolerance = 0,
): string[] {
  const size = W * H * 4;
  if (a.length !== size || b.length !== size) throw new RangeError(`trim comparison requires whole ${W}×${H} frames`);
  const out: string[] = [];
  for (let i = 0; i < a.length; i += 4) {
    let d = 0;
    for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(a[i + k] - b[i + k]));
    if (d <= tolerance) continue;
    const p = i / 4;
    const x = p % W + 0.5, y = H - 1 - Math.floor(p / W) + 0.5;
    const excused = fromEdges(edges, x, y) <= near || cuts.some((c) =>
      Math.hypot(x - c.x, y - c.y) <= c.reach + c.drift + near
      && fromEdges(c.outlines, x, y) <= c.drift + near);
    if (!excused) out.push(`${x},${y}`);
  }
  return out;
}

export const inked = (px: Uint8Array) => {
  let n = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] !== 0) n++;
  return n;
};

/** One test per shape and cap, each against every trim, single-sampled or multisampled. */
export function capCases(antialias: boolean): void {
  for (const [name, path, curved] of SHAPES) {
    for (const cap of ['butt', 'round', 'square'] as const) {
      it(`draws what the rebuilt one does: ${name}, ${cap} caps${antialias ? ', multisampled' : ''}`, () => {
        for (const trim of TRIMS) {
          const stroke: CommandStroke = { width: 9, cap, join: cap === 'round' ? 'round' : 'miter', paint: { color: '#ffb000' }, trim };
          const clipped = paint(frame(path, stroke), antialias, true);
          const rebuilt = paint(frame(path, stroke), antialias, false);
          expect(clipped.programs, JSON.stringify(trim)).toBe(reuses ? 0 : 1);
        if (reuses) expect(clipped.earlierDraws[0].programs, JSON.stringify(trim)).toBe(1);
          expect(rebuilt.programs).toBe(0);
          expect(inked(clipped.px)).toBeGreaterThan(0);
          const near = antialias ? 0.75 : 1 / 16;
          const edges = edgesOf(path, stroke);
          expect(offCuts(clipped.px, rebuilt.px, curved ? bandsOf(path, stroke, trim) : [], edges, near), JSON.stringify(trim)).toEqual([]);
        }
      });
    }
  }
}

const GRADIENT: CommandPaint = {
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: W, y: H }, units: 'local',
  stops: [{ offset: 0, color: '#2060ff' }, { offset: 1, color: '#ff6020' }],
};

/** A stroke's paint, with `anchorColors` asking for a ramp across the path's anchors. */
type StrokePaint = Pick<CommandStroke, 'paint'> & { anchorColors?: true };

/** Blue to red across `path`'s anchors, one RGBA per anchor as `vertexColors` takes them. */
function anchorRamp(path: Path): number[] {
  const n = countPathAnchors(path);
  return Array.from({ length: n }, (_, k) => [k / (n - 1), 0.4, 1 - k / (n - 1), 1]).flat();
}

function strokeFields({ paint, anchorColors }: StrokePaint, path: Path): Pick<CommandStroke, 'paint' | 'vertexColors'> {
  return anchorColors ? { paint, vertexColors: anchorRamp(path) } : { paint };
}

const PAINTS: [string, StrokePaint, CommandPaint, number, number][] = [
  ['translucent', { paint: { color: '#ffb000', opacity: 0.5 } }, { color: '#ffb000' }, 0.5, 1],
  ['a gradient', { paint: GRADIENT }, GRADIENT, 1, 3],
  ['a translucent gradient', { paint: { ...GRADIENT, opacity: 0.6 } as CommandPaint }, GRADIENT, 0.6, 3],
  ['vertex colors', { paint: { color: '#ffffff', opacity: 0.7 }, anchorColors: true }, { color: '#ffffff' }, 0.7, 3],
];

/**
 * One test per shape and paint, each against every trim, for every paint the
 * clip marks and covers rather than drawing straight. Its reference is the stroke rebuilt in the same paint made opaque, drawn in a
 * group of its own at the paint's alpha: the rebuilt ribbon covers some
 * ground twice at a sharp turn, which a stroke's paint must not show. Each
 * may differ by `tolerance` in a channel: the rebuilt ribbon is small enough
 * to batch, which reads a gradient off a ramp, and vertex colors interpolate
 * across triangles the two builds cut differently. Vertex colors are drawn on
 * the curve alone: where a sharp turn's quads overlap, the clipped ribbon's
 * earlier segment paints the overlap, and the rebuilt one splits it at the
 * bisector, so each shows a different anchor's color there.
 */
export function paintCases(antialias: boolean): void {
  for (const [name, path, curved] of SHAPES) {
    for (const [painted, fields, opaquePaint, alpha, tolerance] of PAINTS) {
      if (fields.anchorColors && !curved) continue;
      it(`paints what the rebuilt one does: ${name}, ${painted}${antialias ? ', multisampled' : ''}`, () => {
        for (const trim of TRIMS) {
          const stroke: CommandStroke = { width: 9, cap: 'round', join: 'round', ...strokeFields(fields, path), trim };
          const clipped = paint(frame(path, stroke), antialias, true);
          const once: DrawCommand[] = [{ kind: 'path', path, stroke: { ...stroke, paint: opaquePaint } }];
          const rebuilt = paint(alpha < 1 ? [{ kind: 'group', isolate: true, alpha, children: once }] : once, antialias, false);
          expect(rebuilt.programs).toBe(0);
          expect(clipped.programs, JSON.stringify(trim)).toBe(reuses ? 0 : 1);
        if (reuses) expect(clipped.earlierDraws[0].programs, JSON.stringify(trim)).toBe(1);
          expect(inked(clipped.px)).toBeGreaterThan(0);
          const near = antialias ? 0.75 : 1 / 16;
          const edges = edgesOf(path, stroke);
          const off = offCuts(clipped.px, rebuilt.px, curved ? bandsOf(path, stroke, trim) : [], edges, near, tolerance);
          expect(off.slice(0, 8).map((at) => `${at} ${pixelAt(clipped.px, at)} vs ${pixelAt(rebuilt.px, at)}`), JSON.stringify(trim)).toEqual([]);
        }
      });
    }
  }
}

function pixelAt(px: Uint8Array, at: string): string {
  const [x, y] = at.split(',').map(Number);
  const i = ((H - 1 - Math.floor(y)) * W + Math.floor(x)) * 4;
  return Array.from(px.subarray(i, i + 4)).join('/');
}

/** A view that stretches and shears, so a `{ px }` stroke is built in its metric. */
const STRETCH: Affine = [0.8, 0, 0.25, 0.95, 0, 0];

/** One test per shape, translucent and opaque, each against every trim, in a stretched view. */
export function metricCases(antialias: boolean): void {
  const [a, b, c, d] = STRETCH;
  const { metric } = strokeMetricOf(a, b, c, d);
  const px = 9;
  const seam = 1 / Math.sqrt(Math.abs(a * d - b * c));
  for (const [name, path, curved] of SHAPES) {
    for (const opacity of [1, 0.5]) {
      it(`clips in the view's metric what the rebuilt one draws: ${name}, opacity ${opacity}${antialias ? ', multisampled' : ''}`, () => {
        for (const trim of TRIMS) {
          const stroke: CommandStroke = { width: { px }, cap: 'round', join: 'round', paint: { color: '#30a0ff', opacity }, trim };
          const view = (children: DrawCommand[]): DrawCommand[] => [{ kind: 'group', transform: mat3.fromAffine(STRETCH), children }];
          const clipped = paint(view(frame(path, stroke)), antialias, true);
          const once = view(frame(path, { ...stroke, paint: { color: '#30a0ff' } }));
          const rebuilt = paint(opacity < 1 ? [{ kind: 'group', isolate: true, alpha: opacity, children: once }] : once, antialias, false);
          expect(rebuilt.programs).toBe(0);
          expect(clipped.programs, JSON.stringify(trim)).toBe(reuses ? 0 : 1);
        if (reuses) expect(clipped.earlierDraws[0].programs, JSON.stringify(trim)).toBe(1);
          expect(inked(clipped.px)).toBeGreaterThan(0);
          const edges = edgesOf(path, stroke, {}, metric ?? undefined, STRETCH, seam);
          const cuts = curved ? bandsOf(path, stroke, trim, STRETCH) : [];
          const near = antialias ? 0.75 : 1 / 16;
          const off = offCuts(clipped.px, rebuilt.px, cuts, edges, near, 1);
          expect(off.slice(0, 8).map((at) => `${at} ${pixelAt(clipped.px, at)} vs ${pixelAt(rebuilt.px, at)}`), JSON.stringify(trim)).toEqual([]);
        }
      });
    }
  }
}

/** Every paint a stroke takes, opaque or not, for comparing a stroke with itself. */
const ALL_PAINTS: [string, StrokePaint][] = [
  ['opaque', { paint: { color: '#ffb000' } }],
  ...PAINTS.map(([name, fields]): [string, StrokePaint] => [name, fields]),
];

/**
 * A stroke trimmed to the whole of itself against the same stroke with no
 * trim, which must draw alike pixel for pixel: a tween that ends at the full
 * stroke and then drops its trim does not change a pixel. Sharp turns
 * included, which is where a translucent ribbon could blend twice and a
 * vertex-colored one split its colors another way.
 */
export function wholeCases(antialias: boolean): void {
  for (const [name, path] of SHAPES) {
    for (const [painted, fields] of ALL_PAINTS) {
      it(`draws a whole trim as no trim: ${name}, ${painted}${antialias ? ', multisampled' : ''}`, () => {
        const stroke: CommandStroke = { width: 9, cap: 'round', join: 'round', ...strokeFields(fields, path) };
        for (const view of [undefined, STRETCH]) {
          const at = (s: CommandStroke): DrawCommand[] => (view
            ? [{ kind: 'group', transform: mat3.fromAffine(view), children: frame(path, { ...s, width: { px: 9 } }) }]
            : frame(path, s));
          const untrimmed = paint(at(stroke), antialias, true);
          expect(untrimmed.programs).toBe(1);
          expect(inked(untrimmed.px)).toBeGreaterThan(0);
          for (const trim of [{}, { start: 0, end: 1 }]) {
            const whole = paint(at({ ...stroke, trim }), antialias, true);
            expect(whole.programs).toBe(1);
            expect(offCuts(whole.px, untrimmed.px, [], [], 0), `${JSON.stringify(trim)}${view ? ' stretched' : ''}`).toEqual([]);
          }
        }
      });
    }
  }
}

/** A curved clip, which only the stencil cuts. */
const ROUND_CLIP = pathFromD('M 100 10 C 160 10 190 50 190 80 C 190 120 150 150 100 150 C 40 150 10 120 10 80 C 10 40 50 10 100 10 Z');
const SECOND_CLIP = pathFromD('M 0 0 L 150 0 C 170 60 170 100 150 160 L 0 160 Z');

/** How a stencil user is checked: pixels it must ink itself, how many fills it draws through the stencil's parity,
 *  whether its second frame reuses the first's, and the clips no ink may land outside of. */
interface StencilChecks { probes?: [number, number][]; parityFills?: number; reuses?: true; clips?: Path[] }

/** Wrappers around a drawing, each one something else in the renderer that holds the stencil. */
export const STENCIL_USERS: [string, (children: DrawCommand[]) => DrawCommand[], StencilChecks?][] = [
  ['a curved clip', (children) => [{ kind: 'group', clip: ROUND_CLIP, children }], { clips: [ROUND_CLIP] }],
  ['two nested curved clips', (children) => [{ kind: 'group', clip: ROUND_CLIP, children: [{ kind: 'group', clip: SECOND_CLIP, children }] }],
    { clips: [ROUND_CLIP, SECOND_CLIP] }],
  ['an isolated group under a clip', (children) => [{ kind: 'group', clip: ROUND_CLIP, children: [{ kind: 'group', isolate: true, children }] }],
    { clips: [ROUND_CLIP] }],
  ['a retained group', (children) => [{ kind: 'group', retain: 'trim-stencil', children }], { reuses: true }],
  ['even-odd fills drawn through the stencil either side', (children) => [
    { kind: 'path', path: stencilledEvenOdd(pathFromD('M 20 20 L 180 20 L 180 70 L 20 70 Z')), fill: { paint: { color: '#20c060', opacity: 0.5 } } },
    ...children,
    { kind: 'path', path: stencilledEvenOdd(pathFromD('M 20 90 L 180 90 L 180 140 L 20 140 Z')), fill: { paint: { color: '#c02060', opacity: 0.5 } } },
  ], { probes: [[30, 30], [30, 130]], parityFills: 2 }],
];

/** Pixels `px` inks whose centers lie farther than a pixel outside any of `clips`, as "x,y". */
function outside(px: Uint8Array, clips: readonly Path[]): string[] {
  const out: string[] = [];
  for (let i = 3; i < px.length; i += 4) {
    if (px[i] === 0) continue;
    const p = (i - 3) / 4;
    const x = p % W + 0.5, y = H - 1 - Math.floor(p / W) + 0.5;
    if (clips.some((clip) => !pathContainsPoint(clip, x, y) && pathDistanceToPoint(clip, x, y) > 1)) out.push(`${x},${y}`);
  }
  return out;
}

/**
 * A translucent trimmed stroke inside each stencil user, against the stroke painted once inside the same. Where the
 * user clips, both renders must also leave everything outside its clips bare, and the trims together must ink some of
 * that ground unclipped: the comparison alone would pass with the clip ignored by both.
 */
export function stencilCases(antialias: boolean): void {
  for (const [name, wrap, { probes = [], parityFills = 0, reuses, clips = [] } = {}] of STENCIL_USERS) {
    it(`marks and covers inside ${name}${antialias ? ', multisampled' : ''}`, () => {
      let beyond = 0;
      for (const trim of TRIMS) {
        const stroke: CommandStroke = { width: 9, cap: 'round', join: 'round', paint: { color: '#ffb000', opacity: 0.5 }, trim };
        const clipped = paint(wrap(frame(zigzag, stroke)), antialias, true, reuses ? 2 : 1);
        const once: DrawCommand = { kind: 'group', isolate: true, alpha: 0.5, children: frame(zigzag, { ...stroke, paint: { color: '#ffb000' } }) };
        const rebuilt = paint(wrap([once]), antialias, false);
        expect(clipped.reused).toBe(reuses ? 1 : 0);
        expect(clipped.parityMarks, `fills through the stencil, ${JSON.stringify(trim)}`).toBe(parityFills);
        expect(rebuilt.parityMarks, `reference fills through the stencil, ${JSON.stringify(trim)}`).toBe(parityFills);
        expect(rebuilt.programs).toBe(0);
        expect(clipped.programs, JSON.stringify(trim)).toBe(reuses ? 0 : 1);
        if (reuses) expect(clipped.earlierDraws[0].programs, JSON.stringify(trim)).toBe(1);
        expect(inked(clipped.px)).toBeGreaterThan(0);
        for (const [x, y] of probes) {
          const alpha = ((H - 1 - y) * W + x) * 4 + 3;
          expect(clipped.px[alpha], `fill at ${x},${y}`).toBeGreaterThan(0);
          expect(rebuilt.px[alpha], `reference fill at ${x},${y}`).toBeGreaterThan(0);
        }
        if (clips.length > 0) {
          expect(outside(clipped.px, clips).slice(0, 8), `clipped ink outside the clip, ${JSON.stringify(trim)}`).toEqual([]);
          expect(outside(rebuilt.px, clips).slice(0, 8), `reference ink outside the clip, ${JSON.stringify(trim)}`).toEqual([]);
          beyond += outside(paint(frame(zigzag, stroke), antialias, true).px, clips).length;
        }
        const near = antialias ? 0.75 : 1 / 16;
        const off = offCuts(clipped.px, rebuilt.px, [], edgesOf(zigzag, stroke), near, 1);
        expect(off.slice(0, 8).map((at) => `${at} ${pixelAt(clipped.px, at)} vs ${pixelAt(rebuilt.px, at)}`), JSON.stringify(trim)).toEqual([]);
      }
      if (clips.length > 0) expect(beyond, 'unclipped ink outside the clip').toBeGreaterThan(0);
    });
  }
}
