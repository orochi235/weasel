import { describe, it, expect, vi, afterEach } from 'vitest';
import * as fc from 'fast-check';
import type { DrawCommand, PathDrawCommand, TextDrawCommand } from '@weasel-js/renderer';
import { buildDebugOverlayCommands, createDebugOverlayLayer } from './createDebugOverlayLayer';
import { createDebugSink } from './createDebugSink';
import { measureTextBounds } from '@weasel-js/text';
import { DEBUG_FONT, holdDebugFont } from './overlayPanels';
import { isCanvasFont, unregisterCanvasFont } from '@weasel-js/font';
import type { CreateDebugOverlayLayerOptions } from './index';
import { DEFAULT_DEBUG_STROKES, DEFAULT_DEBUG_THEME } from './defaultTheme';

const DIMS = { width: 800, height: 600, dpr: 1 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

describe('createDebugOverlayLayer', () => {
  it('is registered as a screen-space layer', () => {
    const opts: CreateDebugOverlayLayerOptions = {
      sink: createDebugSink({ bounds: true }),
      config: { bounds: true },
    };
    const layer = createDebugOverlayLayer(opts);
    expect(layer.space).toBe('screen');
    expect(layer.id).toBe('debug-overlay');
  });

  it('emits one rect path per hitbox when hitboxes flag is on', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    const layer = createDebugOverlayLayer({ sink, config: { hitboxes: true } });
    const tree = layer.draw(null, VIEW, DIMS);
    expect(tree.filter((c) => c.kind === 'path')).toHaveLength(1);
    const cmd = tree[0] as PathDrawCommand;
    expect(cmd.stroke?.dash).toEqual([2, 2]);
  });

  it('draws a recorded path hitbox mapped to the screen', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'body', { kind: 'path', path: { kind: 'rect', x: 10, y: 20, width: 30, height: 40 } });
    const tree = createDebugOverlayLayer({ sink, config: { hitboxes: true } })
      .draw(null, { x: 5, y: 10, scale: { x: 2, y: 2 } }, DIMS);
    expect((tree[0] as PathDrawCommand).path).toEqual({ kind: 'rect', x: 10, y: 20, width: 60, height: 80 });
  });

  it('anchors layer panel to canvas right edge using dims.width', () => {
    const sink = createDebugSink({ layers: true });
    sink.recordLayer('grid', 'Grid', 'world', 0);
    const layer = createDebugOverlayLayer({ sink, config: { layers: true } });
    const tree = layer.draw(null, VIEW, { width: 1000, height: 600, dpr: 1 });
    // Expect the bg rect to be near the right edge of the 1000px canvas.
    const bg = tree.find((c) => c.kind === 'path') as PathDrawCommand;
    expect(bg).toBeDefined();
    const r = bg.path as { x: number; width: number };
    expect(r.x + r.width).toBeLessThan(1000);
    expect(r.x).toBeGreaterThan(800);
  });

  describe('with every feature on, on a 240 px canvas and a long layer id', () => {
    const id = 'a-layer-whose-id-runs-to-forty-chars-xyz'.repeat(4);
    const dims = { width: 240, height: 300, dpr: 1 };
    const all = { hitboxes: true, handles: true, bounds: true, origins: true, snap: true, layers: true, ids: true, fps: true, viewport: true };
    /** Each text panel as its box and its rows, in the order emitted. */
    const panels = (cmds: readonly DrawCommand[]) => {
      const out: { box: { x: number; y: number; width: number; height: number }; rows: string[]; lastY?: number }[] = [];
      for (const c of cmds) {
        if (c.kind === 'path' && c.path.kind === 'rect' && c.fill) out.push({ box: c.path, rows: [] });
        else if (c.kind === 'text' && out.length) {
          const p = out[out.length - 1]!;
          const text = c.runs.map((r) => r.text).join('');
          if (p.lastY === c.y) p.rows.push(p.rows.pop() + ' ' + text);
          else p.rows.push(text);
          p.lastY = c.y;
        }
      }
      return out.filter((p) => p.rows.length > 0);
    };
    const meet = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const draw = () => {
      const sink = createDebugSink(all);
      const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
      sink.beginFrame({ width: 240, height: 300 });
      sink.recordLayer(id, id, 'world', 0);
      sink.recordViewport('pan', view, { x: -5, y: 0, scale: { x: 1, y: 1 } });
      sink.recordFrame({ paintMs: 1, drawCalls: 2, layers: [{ id, drawCalls: 2, ms: 1 }] });
      return panels(buildDebugOverlayCommands(sink.snapshot(), all, view, dims, [0, 16]));
    };

    it.each([[240, 200], [240, 300], [480, 200], [800, 400]])('fits crowded panels in %i by %i', (width, height) => {
      const sink = createDebugSink(all);
      const layers = Array.from({ length: 20 }, (_, index) => ({
        id: id + index, drawCalls: 1, ms: 1,
      }));
      layers.forEach((layer, index) => sink.recordLayer(layer.id, layer.id, 'world', index));
      const from = { ...VIEW, scale: { x: 1, y: 2 } };
      const to = { ...VIEW, scale: { x: 2, y: 4 } };
      sink.recordViewport('zoom', from, to);
      sink.recordFrame({ paintMs: 20, drawCalls: 20, layers });
      const result = panels(buildDebugOverlayCommands(sink.snapshot(), all, to, { width, height }, [0, 16]));
      const readout = result.at(-1)!;
      expect(readout.rows.join(' ')).toMatch(/x .*1\.000 → 2\.000.*y .*2\.000 → 4\.000/);
      if (height < 400) expect(result.some(({ rows }) => rows.some((row) => / more| rows hidden/.test(row)))).toBe(true);
      for (const [index, panel] of result.entries()) {
        expect(panel.box.y).toBeGreaterThanOrEqual(8);
        expect(panel.box.y + panel.box.height).toBeLessThanOrEqual(height - 8);
        for (const other of result.slice(index + 1)) expect(meet(panel.box, other.box)).toBe(false);
      }
    });

    it('keeps every panel inside the left margin, a long row keeping its start and losing its tail', () => {
      const ps = draw();
      for (const p of ps) {
        expect(p.box.x).toBeGreaterThanOrEqual(8);
        expect(p.box.x + p.box.width).toBeLessThanOrEqual(240 - 8 + 0.001);
      }
      const layers = ps.find((p) => p.rows[0]!.startsWith('[0] '))!;
      expect(layers.rows[0]).toMatch(/^\[0\] a-layer-whose/);
      expect(layers.rows[0]!.endsWith('…')).toBe(true);
    });

    it('puts the layer list below the frame panel rather than under it, and covers none of the readout', () => {
      const ps = draw();
      const layers = ps.find((p) => p.rows[0]!.startsWith('[0] '))!;
      const frame = ps.find((p) => p.rows[0]!.startsWith('fps'))!;
      const readout = ps.find((p) => p.rows[0]!.startsWith('pan'))!;
      expect(meet(layers.box, frame.box)).toBe(false);
      expect(layers.box.y).toBeGreaterThanOrEqual(frame.box.y + frame.box.height);
      expect(ps[ps.length - 1]).toBe(readout);
      expect(readout.box.y + readout.box.height).toBeLessThanOrEqual(300 - 8 + 0.001);
    });
  });

  it('fits measured panel text across canvas sizes, flags, and layer IDs', async () => {
    const release = holdDebugFont();
    try {
      await fc.assert(fc.property(
        fc.integer({ min: 36, max: 550 }), fc.integer({ min: 36, max: 400 }),
        fc.boolean(), fc.boolean(), fc.boolean(), fc.integer({ min: 1, max: 18 }),
        (width, height, fps, layers, viewport, count) => {
          const flags = { fps, layers, viewport };
          const sink = createDebugSink(flags);
          const dims = { width, height, dpr: 1 };
          const ids = Array.from({ length: count }, (_, i) => i % 2 ? `地形道路建物境界-${i}` : `a-long-layer-name-${i}`);
          ids.forEach((id, index) => sink.recordLayer(id, id, 'world', index));
          sink.recordViewport('pan', VIEW, { ...VIEW, x: 40, y: 100 });
          const build = () => buildDebugOverlayCommands(sink.snapshot(), flags, VIEW, dims, [0, 16]);
          const before = texts(build()).includes('fps');
          sink.recordFrame({ drawCalls: count, paintMs: 5, layers: ids.map((id) => ({ id, drawCalls: 1, ms: 1 })) });
          const commands = build();
          if (before) expect(texts(commands)).toContain('fps');
          const boxes: { x: number; y: number; width: number; height: number }[] = [];
          for (const c of commands) {
            if (c.kind === 'path' && c.path.kind === 'rect' && c.fill) {
              const box = c.path;
              expect(box.x).toBeGreaterThanOrEqual(8 - 1e-6);
              expect(box.y).toBeGreaterThanOrEqual(8);
              expect(box.x + box.width).toBeLessThanOrEqual(width - 8 + 1e-6);
              expect(box.y + box.height).toBeLessThanOrEqual(height - 8);
              for (const other of boxes) {
                expect(box.x < other.x + other.width && other.x < box.x + box.width
                  && box.y < other.y + other.height && other.y < box.y + box.height).toBe(false);
              }
              boxes.push(box);
            } else if (c.kind === 'text') {
              const box = boxes.at(-1)!;
              const advance = measureTextBounds(c.runs[0]!.text, c.style).width;
              expect(c.x + advance).toBeLessThanOrEqual(box.x + box.width - 6 + 1e-6);
            }
          }
        },
      ), { seed: 2541 });
    } finally {
      release();
    }
  });

  it('keeps both deltas and complete zoom values on a narrow canvas', () => {
    const sink = createDebugSink({ viewport: true });
    const draw = () => texts(buildDebugOverlayCommands(sink.snapshot(), { viewport: true }, VIEW, { width: 180, height: 120 }));
    sink.recordViewport('pan', VIEW, { ...VIEW, x: 40, y: 100 });
    expect(draw().join(' ')).toMatch(/−40\.0.*−100\.0/);
    sink.recordViewport('zoom', VIEW, { ...VIEW, scale: { x: 2, y: 2 } });
    expect(draw().join(' ')).toMatch(/×2\.000.*1\.000 → 2\.000/);
  });

  it('keeps the layer list beside the frame panel on a canvas wide enough for both', () => {
    const sink = createDebugSink({ layers: true, fps: true });
    sink.recordLayer('grid', 'Grid', 'world', 0);
    const cmds = buildDebugOverlayCommands(sink.snapshot(), { layers: true, fps: true }, VIEW, DIMS, [0, 16]);
    const boxes = cmds.filter((c): c is PathDrawCommand => c.kind === 'path' && c.path.kind === 'rect' && !!c.fill)
      .map((c) => c.path as { y: number });
    expect(boxes.map((b) => b.y)).toEqual([8, 8]);
  });

  it('applies per-feature stroke overrides, defaulting the rest', () => {
    const sink = createDebugSink({ hitboxes: true, bounds: true });
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    sink.recordBounds('a', { x: 0, y: 0, width: 10, height: 10 });
    const layer = createDebugOverlayLayer({
      sink,
      config: { hitboxes: true, bounds: true, strokes: { hitbox: { width: 3 } } },
    });
    const [hitbox, bounds] = layer.draw(null, VIEW, DIMS) as PathDrawCommand[];
    expect(hitbox.stroke?.width).toBe(3);
    // An override with no `dash` is a solid line, not the default's dash.
    expect(hitbox.stroke?.dash).toBeUndefined();
    expect(bounds.stroke?.width).toBe(1);
  });

  it('skips a feature when its config flag is off', () => {
    const sink = createDebugSink({ bounds: true, origins: true });
    sink.recordBounds('a', { x: 0, y: 0, width: 10, height: 10 });
    sink.recordOrigin('a', { x: 0, y: 0 });
    const layer = createDebugOverlayLayer({ sink, config: { bounds: true } });
    const tree = layer.draw(null, VIEW, { width: 200, height: 100, dpr: 1 });
    // bounds: 1 path. origins: 0.
    expect(tree.filter((c) => c.kind === 'path')).toHaveLength(1);
  });

  it('outlines the previous viewport and trails a pan\'s grab point to where it is now', () => {
    const sink = createDebugSink({ viewport: true });
    const from = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const to = { x: -100, y: -40, scale: { x: 1, y: 1 } };
    sink.recordViewport('pan', from, to, { x: 50, y: 50 });
    const tree = createDebugOverlayLayer({ sink, config: { viewport: true } }).draw(null, to, DIMS);
    const outline = tree[0] as PathDrawCommand;
    // The old viewport's top-left, seen through the panned camera.
    expect(outline.path).toMatchObject({ kind: 'rect', x: 100, y: 40, width: 800, height: 600 });
    const trail = tree.find((c) => c.kind === 'path' && c.path.kind === 'polygon'
      && (c.path as { commands: Uint8Array }).commands.length === 2) as PathDrawCommand;
    const coords = Array.from((trail.path as { coords: Float32Array }).coords);
    expect(coords).toEqual([50, 50, 150, 90]);
    expect(texts(tree).some((t) => t.includes('+100.0') && t.includes('+40.0'))).toBe(true);
  });

  it('keeps the outline of the viewport a pan started from after the canvas shrinks', () => {
    const sink = createDebugSink({ viewport: true });
    const layer = createDebugOverlayLayer({ sink, config: { viewport: true } });
    const from = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    const to = { x: -50, y: 0, scale: { x: 2, y: 2 } };
    sink.beginFrame({ width: 800, height: 600 });
    sink.recordViewport('pan', from, to);
    sink.beginFrame({ width: 400, height: 600 });
    const outline = layer.draw(null, to, { width: 400, height: 600, dpr: 1 })[0] as PathDrawCommand;
    expect(outline.path).toMatchObject({ kind: 'rect', x: 100, y: 0, width: 800, height: 600 });
  });

  it('keeps the size a drag started at when the canvas is resized in the middle of it', () => {
    const sink = createDebugSink({ viewport: true });
    const from = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    sink.beginFrame({ width: 800, height: 600 });
    const gesture = {};
    sink.recordViewport('pan', from, { x: -10, y: 0, scale: { x: 1, y: 1 } }, undefined, gesture);
    sink.beginFrame({ width: 400, height: 300 });
    const to = { x: -20, y: 0, scale: { x: 1, y: 1 } };
    sink.recordViewport('pan', from, to, undefined, gesture);
    expect(sink.snapshot().viewport!.size).toEqual({ width: 800, height: 600 });
    sink.recordViewport('pan', from, to, undefined, {});
    expect(sink.snapshot().viewport!.size).toEqual({ width: 400, height: 300 });
  });

  it('reads a zoom as a factor and the scale it moved between', () => {
    const sink = createDebugSink({ viewport: true });
    const from = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const to = { x: 25, y: 25, scale: { x: 2, y: 2 } };
    sink.recordViewport('zoom', from, to, { x: 50, y: 50 });
    const tree = createDebugOverlayLayer({ sink, config: { viewport: true } }).draw(null, to, DIMS);
    const outline = tree[0] as PathDrawCommand;
    expect(outline.path).toMatchObject({ x: -50, y: -50, width: 1600, height: 1200 });
    expect(texts(tree).some((t) => t.includes('×2.000') && t.includes('1.000 → 2.000'))).toBe(true);
  });

  it('aligns frame statistics in measured columns', () => {
    const debug = {
      ...createDebugSink({ fps: true }).snapshot(),
      frame: {
        paintMs: 12.25,
        drawCalls: 117,
        layers: [
          { id: 'scene', drawCalls: 110, ms: 11.5 },
          { id: 'selection-overlay', drawCalls: 7, ms: 0.75 },
        ],
      },
    };
    const commands = buildDebugOverlayCommands(debug, { fps: true }, VIEW, DIMS, [0, 16, 32, 48]);
    const numeric = commands.filter((c): c is TextDrawCommand => c.kind === 'text' && /^\d+\.\d+$/.test(c.runs[0]!.text));
    expect(numeric.map((c) => c.runs[0]!.text)).toEqual(['62.50', '16.00', '12.25', '11.50', '0.75']);
    expect(numeric.map((c) => c.x)).toEqual([numeric[0]!.x, numeric[0]!.x, numeric[0]!.x, numeric[0]!.x, expect.any(Number)]);
    expect(numeric[4]!.x).toBeGreaterThan(numeric[0]!.x);
  });
});

function texts(tree: readonly DrawCommand[]): string[] {
  return tree
    .filter((c): c is TextDrawCommand => c.kind === 'text')
    .map((c) => c.runs.map((r) => r.text).join(''));
}

describe('hitboxes under non-uniform zoom', () => {
  const SQUISH = { x: 0, y: 0, scale: { x: 4, y: 1 } };
  const extents = (cmd: PathDrawCommand) => {
    const c = (cmd.path as { coords: ArrayLike<number> }).coords;
    const xs: number[] = [], ys: number[] = [];
    for (let i = 0; i < c.length; i += 2) { xs.push(c[i]); ys.push(c[i + 1]); }
    return { width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
  };

  it('draws a world circle as the ellipse it lands on screen as', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'handle', { kind: 'circle', cx: 10, cy: 10, r: 2 });
    const [cmd] = createDebugOverlayLayer({ sink, config: { hitboxes: true } })
      .draw(null, SQUISH, DIMS) as PathDrawCommand[];
    const e = extents(cmd);
    expect(e.width).toBeCloseTo(16, 4);
    expect(e.height).toBeCloseTo(4, 4);
  });

  it('draws a rotated rect turned, not as its unrotated box', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'handle', {
      kind: 'rect', x: 0, y: 0, width: 10, height: 10, rotation: Math.PI / 4,
    });
    const [cmd] = createDebugOverlayLayer({ sink, config: { hitboxes: true } })
      .draw(null, SQUISH, DIMS) as PathDrawCommand[];
    const e = extents(cmd);
    // A 10-square turned 45° spans 10·√2 on each world axis.
    expect(e.width).toBeCloseTo(4 * 10 * Math.SQRT2, 3);
    expect(e.height).toBeCloseTo(10 * Math.SQRT2, 3);
  });
});

describe('the ids feature', () => {
  it('puts a label inside the top of its bounds, as text commands are top-anchored', () => {
    const sink = createDebugSink({ ids: true });
    sink.recordBounds('a', { x: 100, y: 50, width: 40, height: 12 });
    const [label] = createDebugOverlayLayer({ sink, config: { ids: true } })
      .draw(null, VIEW, DIMS) as TextDrawCommand[];
    expect(label!.kind).toBe('text');
    expect(label!.y).toBeGreaterThanOrEqual(50);
    // A 10 px label starting inside a 12 px box ends within it.
    expect(label!.y + 10).toBeLessThanOrEqual(62);
  });
});

describe('the overlay text face', () => {
  it('is served in an app that registered no fonts while a stack shows it, for id labels and panels alike', () => {
    const sink = createDebugSink({ ids: true, layers: true });
    sink.recordBounds('a', { x: 0, y: 0, width: 10, height: 10 });
    sink.recordLayer('scene', 'Scene', 'world', 0);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    for (const config of [{ ids: true }, { layers: true }]) {
      unregisterCanvasFont(DEBUG_FONT);
      const layer = createDebugOverlayLayer({ sink, config });
      const unsubscribe = layer.subscribe!(() => {});
      const families = layer.draw(null, view, { width: 100, height: 100, dpr: 1 })
        .filter((c): c is TextDrawCommand => c.kind === 'text')
        .flatMap((c) => c.runs.map((r) => r.fontFamily));
      expect(families.length).toBeGreaterThan(0);
      for (const family of families) expect(isCanvasFont(family)).toBe(true);
      unsubscribe();
      expect(isCanvasFont(DEBUG_FONT)).toBe(false);
    }
  });

  it('registers no font by building commands', () => {
    unregisterCanvasFont(DEBUG_FONT);
    const sink = createDebugSink({ layers: true });
    sink.recordLayer('scene', 'Scene', 'world', 0);
    buildDebugOverlayCommands(sink.snapshot(), { layers: true }, VIEW, DIMS);
    expect(isCanvasFont(DEBUG_FONT)).toBe(false);
  });
});

describe('theme and stroke overrides', () => {
  it('treats an entry set to undefined as absent, keeping the default', () => {
    const sink = createDebugSink({ hitboxes: true });
    sink.recordHitbox('a', 'body', { kind: 'rect', x: 0, y: 0, width: 10, height: 10 });
    const [cmd] = buildDebugOverlayCommands(sink.snapshot(), {
      hitboxes: true, strokes: { hitbox: undefined }, theme: { hitboxStroke: undefined },
    }, VIEW, DIMS) as PathDrawCommand[];
    expect(cmd!.stroke?.width).toBe(DEFAULT_DEBUG_STROKES.hitbox.width);
    expect(cmd!.stroke?.paint).toEqual({ kind: 'solid', color: DEFAULT_DEBUG_THEME.hitboxStroke });
  });
});

describe('the frame-rate readout', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  const fpsLine = (cmds: DrawCommand[]) => texts(cmds).slice(0, 2).join(' ');

  /** A sink and its layer, painted as a canvas paints them: the sink's frame opened, the layer drawn, the frame closed. */
  const painted = () => {
    const sink = createDebugSink({ fps: true });
    const layer = createDebugOverlayLayer({ sink, config: { fps: true } });
    return (): DrawCommand[] => {
      sink.beginFrame();
      const cmds = layer.draw(null, VIEW, DIMS);
      sink.endFrame!();
      return cmds;
    };
  };

  it('reads the current cadence after an idle spell, not one averaged across it', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const paint = painted();
    for (let i = 0; i < 30; i++) { now = i * 16; paint(); }
    now += 10_000;
    let cmds: DrawCommand[] = [];
    for (let i = 0; i < 10; i++) { now += 16; cmds = paint(); }
    expect(fpsLine(cmds)).toMatch(/fps\s+62\.50/);
  });

  it('shows the rate and interval of a canvas repainting once every two seconds', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const paint = painted();
    let cmds: DrawCommand[] = [];
    for (let i = 0; i < 4; i++) { now = i * 2000; cmds = paint(); }
    const lines = texts(cmds);
    expect(lines.slice(0, 2)).toEqual(['fps', '0.50']);
    expect(lines.slice(2, 5)).toEqual(['frame', '2000.00', 'ms']);
  });

  it('counts paints the sink saw open, not draws of the layer outside one', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const sink = createDebugSink({ fps: true });
    const layer = createDebugOverlayLayer({ sink, config: { fps: true } });
    for (let i = 0; i < 5; i++) {
      now = i * 20;
      sink.beginFrame();
      layer.draw(null, VIEW, DIMS);
      sink.endFrame!();
      // An id read replaying the frame between paints.
      now += 5;
      layer.draw(null, VIEW, DIMS);
    }
    now = 100;
    sink.beginFrame();
    expect(fpsLine(layer.draw(null, VIEW, DIMS))).toMatch(/fps\s+50\.00/);
  });

  it("counts its own draws for a host whose snapshot counts no paints", () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { paints: _paints, ...snapshot } = createDebugSink({ fps: true }).snapshot();
    const layer = createDebugOverlayLayer({ sink: { snapshot: () => snapshot }, config: { fps: true } });
    let cmds: DrawCommand[] = [];
    for (let i = 0; i < 4; i++) { now = i * 25; cmds = layer.draw(null, VIEW, DIMS); }
    expect(fpsLine(cmds)).toMatch(/fps\s+40\.00/);
  });
});

describe('the ids feature on a flipped view', () => {
  it('puts a label inside the screen top-left of its bounds when both axes are flipped', () => {
    const sink = createDebugSink({ ids: true });
    sink.recordBounds('a', { x: 100, y: 50, width: 40, height: 12 });
    const view = { x: 0, y: 0, scale: { x: -1, y: -1 } };
    const [label] = createDebugOverlayLayer({ sink, config: { ids: true } })
      .draw(null, view, DIMS) as TextDrawCommand[];
    // World x 100..140 lands at screen -140..-100, and y 50..62 at -62..-50.
    expect(label!.x).toBeGreaterThanOrEqual(-140);
    expect(label!.x).toBeLessThan(-100);
    expect(label!.y).toBeGreaterThanOrEqual(-62);
    expect(label!.y + 10).toBeLessThanOrEqual(-50);
  });
});
