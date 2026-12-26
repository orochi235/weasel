/**
 * A stroke's paint, and an even-odd fill, are both full `Paint`s. SVG
 * import puts gradients in either deliberately, so the renderer has to paint
 * one rather than refuse it.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import type { PolygonPath, Stroke, Paint } from '@weasel-js/core';
import { parseSvg, svgNodesToKitDrafts } from '@weasel-js/svg';
import type { Node } from 'core/scene/types';
import { findNodeShape } from './NodeShape';
import { glProgramHandle, createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { WeaselRenderer } from '@weasel-js/renderer';
import { MAX_EVENODD_RESOLVE_WORK } from '@weasel-js/geom/tessellate';
import type { DrawCommand } from '@weasel-js/renderer';
import { _resetStrokeMeshCacheForTests, _setBatchCutsForTests } from '@weasel-js/renderer/test-seams';

const M = 0, L = 1, Z = 4;

function horizontalLine(): PolygonPath {
  return {
    kind: 'polygon',
    commands: new Uint8Array([M, L, L]),
    coords: new Float32Array([0, 0, 100, 0, 200, 0]),
    fillRule: 'nonzero',
  };
}

/** An open polyline whose silhouette has an interior, so the stencilling draw of it writes pixels: a straight
 *  line's has none, and a draw of no indices is no draw at all. */
function bentLine(): PolygonPath {
  return {
    kind: 'polygon',
    commands: new Uint8Array([M, L, L]),
    coords: new Float32Array([0, 0, 100, 100, 200, 0]),
    fillRule: 'nonzero',
  };
}

const STOPS = [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }];

const GRADIENT: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 200, y: 0 },
  stops: STOPS,
  units: 'local',
};

const STENCIL_TEST = 0x0B90;
const EQUAL = 0x0202;

interface DrawState {
  readonly stencilEnabled: boolean;
  readonly stencilFunc: readonly unknown[] | null;
  readonly colorWrite: boolean;
  readonly program: unknown;
}

/** The GL state each `drawElements` of a frame sees, replayed from the
 *  recorded call sequence. */
function statesAtDraws(rec: Recorder): DrawState[] {
  let stencilEnabled = false;
  let stencilFunc: readonly unknown[] | null = null;
  let colorWrite = true;
  let program: unknown = null;
  const states: DrawState[] = [];
  for (const call of rec.calls) {
    if (call.name === 'enable' && call.args[0] === STENCIL_TEST) stencilEnabled = true;
    else if (call.name === 'disable' && call.args[0] === STENCIL_TEST) stencilEnabled = false;
    else if (call.name === 'stencilFunc') stencilFunc = call.args;
    else if (call.name === 'colorMask') colorWrite = call.args[0] === true;
    else if (call.name === 'useProgram') program = call.args[0];
    else if (call.name === 'drawElements') {
      states.push({ stencilEnabled, stencilFunc, colorWrite, program });
    }
  }
  return states;
}

type Recorder = ReturnType<typeof createGLRecorder>;

describe('renderer — non-solid stroke paint', () => {
  let recorder: Recorder;
  let r: WeaselRenderer;

  beforeEach(() => {
    _resetStrokeMeshCacheForTests();
    recorder = createGLRecorder();
    r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
  });

  const render = (stroke: Stroke, path: PolygonPath = horizontalLine()): void => {
    recorder.reset();
    r.render([{ kind: 'path', path, stroke } as DrawCommand]);
  };

  it('paints a gradient stroke instead of throwing', () => {
    expect(() => render({ width: 10, paint: GRADIENT })).not.toThrow();
  });

  /** Inner/outer alignment paints a doubled ribbon and stencils half of it
   *  away, so the ribbon draw carries GL state this function set up itself.
   *  Drawing the paint through `drawPathFillByKind` draws under `clipTest`,
   *  which at clip depth 0 disables the stencil test outright — the stroke
   *  then paints at double width, centred, and nothing throws. */
  it('keeps the alignment stencil test for a gradient ribbon', () => {
    // Off, an aligned stroke is cut on the CPU rather than stencilled.
    _setBatchCutsForTests(r, false);
    for (const [align, keepRef] of [['inner', 0x01], ['outer', 0x00]] as const) {
      render({ width: 10, align, paint: GRADIENT }, bentLine());
      const draws = statesAtDraws(recorder);
      // The silhouette into stencil bit 0, then the ribbon clipped against it.
      expect(draws).toHaveLength(2);
      const [silhouette, ribbon] = draws;
      expect(silhouette.colorWrite).toBe(false);
      expect(ribbon.colorWrite).toBe(true);
      expect(ribbon.stencilEnabled).toBe(true);
      expect(ribbon.stencilFunc).toEqual([EQUAL, keepRef, 0x01]);
    }
  });
});

/** A one-row, 256-texel RGBA write — `GradientRampAtlas` bakes the stops into
 *  one and puts it in a row of the frame's atlas. */
function uploadedRamps(rec: Recorder): readonly unknown[][] {
  return rec.calls
    .filter((c) => c.name === 'texSubImage2D' && c.args[4] === 256 && c.args[5] === 1)
    .map((c) => c.args as unknown[]);
}

/** Even-odd, it carries a second contour of no area along its first edge: an
 *  even-odd fill whose outlines never meet is triangulated and batches, and
 *  these need one that keeps the stencil. */
/** Even-odd, it carries a contour of no area running back and forth along its
 *  first edge, enough edges of it to put the fill past what the tessellator
 *  resolves, so it keeps the stencil fan. */
const PAD = Math.ceil(Math.sqrt(MAX_EVENODD_RESOLVE_WORK)) + 1;
function square(fillRule: 'nonzero' | 'evenodd'): PolygonPath {
  const touch = fillRule === 'evenodd';
  const pad = touch ? Array.from({ length: PAD + 1 }, (_, k) => (k % 2 ? [100, 0] : [0, 0])).flat() : [];
  return {
    kind: 'polygon',
    commands: new Uint8Array(touch ? [M, L, L, L, Z, M, ...new Array(PAD).fill(L), Z] : [M, L, L, L, Z]),
    coords: new Float32Array([0, 0, 100, 0, 100, 100, 0, 100, ...pad]),
    fillRule,
  };
}

describe('renderer — non-solid even-odd fill', () => {
  let recorder: Recorder;
  let r: WeaselRenderer;

  beforeEach(() => {
    recorder = createGLRecorder();
    r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
  });

  const renderFill = (fillRule: 'nonzero' | 'evenodd', fill: Paint): void => {
    recorder.reset();
    r.render([{ kind: 'path', path: square(fillRule), fill: { paint: fill } } as DrawCommand]);
  };

  it('bakes the gradient ramp for an even-odd fill', () => {
    renderFill('evenodd', GRADIENT);
    const ramps = uploadedRamps(recorder);
    expect(ramps).toHaveLength(1);
    // Red at offset 0, blue at offset 1 — not the black a substituted paint gives.
    const texels = ramps[0][8] as Uint8ClampedArray;
    expect(Array.from(texels.slice(0, 4))).toEqual([255, 0, 0, 255]);
    expect(Array.from(texels.slice(-4))).toEqual([0, 0, 255, 255]);
  });

  // Every gradient has a batch route now, and an even-odd fill must not take
  // it: the batch draws with the stencil test off at clip depth 0, which paints
  // the holes the parity pass exists to leave empty. A nonzero fill of the same
  // paint does batch, which is why this asserts the program by name rather than
  // against an ordinary fill as its reference.
  it('keeps an even-odd gradient out of the batch, on its own program', () => {
    renderFill('nonzero', GRADIENT);
    expect(statesAtDraws(recorder).map((d) => d.program))
      .toEqual([glProgramHandle(r._batchFill())]);

    renderFill('evenodd', GRADIENT);
    const draws = statesAtDraws(recorder);
    // Parity into stencil bit 0, then the paint pass over the odd-covered pixels.
    expect(draws).toHaveLength(2);
    expect(draws[1].program).toBe(glProgramHandle(r._gradFill()));
    expect(draws[1].stencilFunc).toEqual([EQUAL, 0x01, 0x01]);
  });

  /** The parity pass writes bit 0 under a false colour mask and the paint pass
   *  reads it back. Drawing the paint through `drawPathFillByKind` draws
   *  under `clipTest`, which at clip depth 0 disables the stencil test outright —
   *  the fill then paints every covered pixel, holes included. */
  it('keeps the even-odd stencil test for a gradient fill', () => {
    renderFill('evenodd', GRADIENT);
    const [parity, paint] = statesAtDraws(recorder);
    expect(parity.colorWrite).toBe(false);
    expect(paint.colorWrite).toBe(true);
    expect(paint.stencilEnabled).toBe(true);
    expect(paint.stencilFunc).toEqual([EQUAL, 0x01, 0x01]);
  });
});

describe('renderer — a gradient stroke that came from SVG import', () => {
  const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff0000"/><stop offset="1" stop-color="#0000ff"/>
    </linearGradient></defs>
    <rect x="10" y="10" width="100" height="50" fill="none" stroke="url(#g)" stroke-width="4"/>
  </svg>`;

  /** The route a dropped file takes: parser, unpack drafts, then the
   *  `kit:path` painter that turns a leaf's data into draw commands. */
  function importedRect(): { stroke: Stroke; commands: DrawCommand[] } {
    const { nodes } = parseSvg(SVG);
    let seq = 0;
    const drafts = svgNodesToKitDrafts(nodes, () => `n${++seq}`);
    const leaf = drafts.find((d) => d.kind === 'mark');
    if (leaf?.kind !== 'mark') throw new Error('expected a leaf draft');
    const node = { id: leaf.id, pose: leaf.pose, data: leaf.data } as unknown as Node<unknown, string, unknown>;
    const painter = findNodeShape(node)?.paint;
    if (!painter) throw new Error('no painter matched the imported leaf');
    return {
      stroke: leaf.data.stroke as Stroke,
      commands: painter(node, leaf.pose) as DrawCommand[],
    };
  }

  it('carries the paint server onto the stroke as a gradient', () => {
    expect(importedRect().stroke.paint).toMatchObject({ kind: 'linear-gradient' });
  });

  it('renders it, baking the imported stops into a ramp', () => {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    _resetStrokeMeshCacheForTests();
    const { commands } = importedRect();
    recorder.reset();

    expect(() => r.render(commands)).not.toThrow();

    const ramps = uploadedRamps(recorder);
    expect(ramps).toHaveLength(1);
    const texels = ramps[0][8] as Uint8ClampedArray;
    expect(Array.from(texels.slice(0, 4))).toEqual([255, 0, 0, 255]);
    expect(Array.from(texels.slice(-4))).toEqual([0, 0, 255, 255]);
  });
});
