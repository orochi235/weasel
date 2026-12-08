/**
 * Texture paints on text, against real WebGL2 and the real Inter files.
 *
 * Text below `OUTLINE_MIN_SCREEN_PX` draws off the distance-field atlas and
 * text above it draws as tessellated outlines, so the same node changes tier
 * as the view zooms. A raster export draws outlines at every size for a face
 * that has them, so the atlas tier here is a second family registered without.
 *
 * The batch checks are pixel probes rather than a baseline because a
 * screenshot cannot see which draw a pixel came from.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { registerFont, registerFontOutlines, outlineStatus } from '@weasel-js/font';
import type { Fill, Paint } from '@weasel-js/paint';
import { registerPaintKind, asPaint, type PaintKindEntry } from '@weasel-js/paint-kinds';
import {
  createScene,
  registerNodeShape,
  renderSceneToPixels,
  type RasterImage,
  defaultDrawOne,
  type RectPose,
} from '@weasel-js/core';
import { resolvePaintPattern } from '@weasel-js/renderer';
import { meshFromStops } from '@weasel-js/renderer/mesh';
import '@weasel-js/core/mesh';
import { registerEffect } from '@weasel-js/renderer';
import type { DrawCommand } from '@weasel-js/renderer';
import { OUTLINE_MIN_SCREEN_PX } from '@weasel-js/renderer';
import metricsUrl from '../../../../assets/fonts/inter/inter.json?url';
import atlasUrl from '../../../../assets/fonts/inter/inter.png?url';
import ttfUrl from '../../../../assets/fonts/inter/inter.ttf?url';
import { TEXT_PAINTER } from './textPainter';

/** Atlas only, so it draws off the distance field at any size. */
const FAMILY = 'paint-inter-atlas';
/** The same face with outlines, which the outline tier draws from. */
const OUTLINE_FAMILY = 'paint-inter';
const FONT_SIZE = 32;
const TEXT = 'HMWH';
const POSE: RectPose = { x: 4, y: 4, width: 104, height: 44 };
const SOURCE = { x: 0, y: 0, width: 112, height: 52 };

/** Scales either side of the threshold, close enough that the glyphs barely
 *  change size on screen. */
const SDF_SCALE = (OUTLINE_MIN_SCREEN_PX / FONT_SIZE) * 0.92;
const OUTLINE_SCALE = (OUTLINE_MIN_SCREEN_PX / FONT_SIZE) * 1.08;

interface TextData { text: string; style: object; fill: Fill }

/** The node at `scale`, on the tier the live renderer draws it on there. */
function renderNode(fill: Paint, scale: number): RasterImage {
  const fontFamily = scale * FONT_SIZE >= OUTLINE_MIN_SCREEN_PX ? OUTLINE_FAMILY : FAMILY;
  const scene = createScene<TextData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({
    kind: 'mark', layer: 'main', pose: POSE,
    data: { text: TEXT, style: { fontFamily, fontSize: FONT_SIZE }, fill: { paint: fill } },
  });
  return renderSceneToPixels({ scene, sourceRect: SOURCE, scale: { x: scale, y: scale } });
}

function renderCommands(commands: DrawCommand[], scale = 1): RasterImage {
  const scene = createScene<null, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: null });
  return renderSceneToPixels({
    scene,
    drawOne: (() => commands) as never,
    sourceRect: SOURCE,
    scale: { x: scale, y: scale },
    background: '#000000',
  });
}

function pixelAt(img: RasterImage, wx: number, wy: number, scale: number): number[] {
  const px = Math.min(img.width - 1, Math.floor(wx * scale));
  const py = Math.min(img.height - 1, Math.floor(wy * scale));
  const i = (py * img.width + px) * 4;
  return Array.from(img.data.subarray(i, i + 4));
}

/** World points, on a half-unit grid, that both renders cover with solid ink —
 *  well inside a glyph, where the two tiers' edges cannot differ. `floor` is
 *  the alpha that counts as ink. */
function sharedInk(
  a: RasterImage, sa: number, b: RasterImage, sb: number, floor = 250,
): [number, number][] {
  const out: [number, number][] = [];
  for (let wy = POSE.y; wy < POSE.y + POSE.height; wy += 0.5) {
    for (let wx = POSE.x; wx < POSE.x + POSE.width; wx += 0.5) {
      if (pixelAt(a, wx, wy, sa)[3] >= floor && pixelAt(b, wx, wy, sb)[3] >= floor) out.push([wx, wy]);
    }
  }
  return out;
}

function rgbDistance(p: number[], q: number[]): number {
  return Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]));
}

/** Red on the left of the box, blue on the right, in the box's own units —
 *  what the paint panel writes. */
const GRADIENT: Paint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
  stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }],
  units: 'bounds',
};

/** Wide white stripes on a transparent ground, in the box's units. */
const PATTERN: Paint = {
  kind: 'hatch', color: '#ffffff', size: 16, lineWidth: 6,
  units: 'bounds',
};

async function loadOutlines(): Promise<void> {
  // Outlines load on first use, so a render is what starts the fetch.
  for (let i = 0; i < 100 && outlineStatus(OUTLINE_FAMILY) !== 'ready'; i++) {
    renderNode({ kind: 'solid', color: '#ffffff' }, OUTLINE_SCALE);
    await new Promise((r) => setTimeout(r, 20));
  }
  expect(outlineStatus(OUTLINE_FAMILY)).toBe('ready');
}

// For the whole file: the outlines load in `beforeAll`, from a render.
let releasePainter: (() => void) | null = null;
afterAll(() => releasePainter?.());

beforeAll(async () => {
  releasePainter = registerNodeShape(TEXT_PAINTER);
  await registerFont(FAMILY, {}, metricsUrl, atlasUrl);
  await registerFont(OUTLINE_FAMILY, {}, metricsUrl, atlasUrl);
  registerFontOutlines(OUTLINE_FAMILY, {}, ttfUrl);
  await loadOutlines();
});

describe('a gradient on text', () => {
  it('paints the ramp on atlas-tier text, red on the left and blue on the right', () => {
    const img = renderNode(GRADIENT, SDF_SCALE);
    const ink = sharedInk(img, SDF_SCALE, img, SDF_SCALE);
    expect(ink.length).toBeGreaterThan(100);
    const left = ink.filter(([x]) => x < POSE.x + POSE.width * 0.2).map(([x, y]) => pixelAt(img, x, y, SDF_SCALE));
    const right = ink.filter(([x]) => x > POSE.x + POSE.width * 0.8).map(([x, y]) => pixelAt(img, x, y, SDF_SCALE));
    expect(left.length).toBeGreaterThan(10);
    expect(right.length).toBeGreaterThan(10);
    for (const p of left) expect(p[0]).toBeGreaterThan(p[2] + 64);
    for (const p of right) expect(p[2]).toBeGreaterThan(p[0] + 64);
  });

  it('reads the same color at the same world point on either side of the threshold', () => {
    const sdf = renderNode(GRADIENT, SDF_SCALE);
    const outline = renderNode(GRADIENT, OUTLINE_SCALE);
    const ink = sharedInk(sdf, SDF_SCALE, outline, OUTLINE_SCALE);
    expect(ink.length).toBeGreaterThan(100);
    // One pixel of the two grids apart is at most a pixel of ramp, and the
    // ramp crosses 255 levels over ~150 pixels.
    const worst = Math.max(...ink.map(([x, y]) => rgbDistance(
      pixelAt(sdf, x, y, SDF_SCALE), pixelAt(outline, x, y, OUTLINE_SCALE))));
    expect(worst).toBeLessThanOrEqual(8);
  });
});

describe('a gradient on decorated text', () => {
  it('paints the underline with the ramp too', () => {
    const scene = createScene<TextData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({
      kind: 'mark', layer: 'main', pose: POSE,
      data: { text: TEXT, style: { fontFamily: FAMILY, fontSize: FONT_SIZE, underline: true }, fill: { paint: GRADIENT } },
    });
    const img = renderSceneToPixels({ scene, sourceRect: SOURCE, scale: { x: 1, y: 1 } });
    // The underline is the lowest row lit at both ends of the text — no glyph
    // reaches below the baseline at either.
    const inked = (x: number, y: number) => pixelAt(img, x, y + 0.5, 1)[3] >= 128;
    let row = -1;
    for (let y = img.height - 1; y >= 0 && row < 0; y--) {
      if (inked(POSE.x + 4, y) && inked(POSE.x + 80, y)) row = y;
    }
    expect(row).toBeGreaterThan(0);
    const left = pixelAt(img, POSE.x + 4, row + 0.5, 1);
    const right = pixelAt(img, POSE.x + 80, row + 0.5, 1);
    expect(left[0]).toBeGreaterThan(left[2] + 64);
    expect(right[2]).toBeGreaterThan(right[0] + 64);
  });
});

describe('a pattern on text', () => {
  it('shows the stripes on atlas-tier text rather than a flat color', () => {
    const img = renderNode(PATTERN, SDF_SCALE);
    const mask = renderNode({ kind: 'solid', color: '#ffffff' }, SDF_SCALE);
    const ink = sharedInk(mask, SDF_SCALE, mask, SDF_SCALE);
    expect(ink.length).toBeGreaterThan(100);
    const alphas = ink.map(([x, y]) => pixelAt(img, x, y, SDF_SCALE)[3]);
    // Stripes and gaps both fall inside the glyphs.
    expect(alphas.filter((a) => a >= 250).length).toBeGreaterThan(ink.length * 0.15);
    expect(alphas.filter((a) => a <= 5).length).toBeGreaterThan(ink.length * 0.15);
  });

  it('puts the stripes in the same place on either side of the threshold', () => {
    const maskSdf = renderNode({ kind: 'solid', color: '#ffffff' }, SDF_SCALE);
    const maskOutline = renderNode({ kind: 'solid', color: '#ffffff' }, OUTLINE_SCALE);
    const sdf = renderNode(PATTERN, SDF_SCALE);
    const outline = renderNode(PATTERN, OUTLINE_SCALE);
    const ink = sharedInk(maskSdf, SDF_SCALE, maskOutline, OUTLINE_SCALE);
    expect(ink.length).toBeGreaterThan(100);
    // Only a stripe's own antialiased edge may disagree.
    const agree = ink.filter(([x, y]) => Math.abs(
      pixelAt(sdf, x, y, SDF_SCALE)[3] - pixelAt(outline, x, y, OUTLINE_SCALE)[3]) <= 64);
    expect(agree.length).toBeGreaterThan(ink.length * 0.9);
  });
});

describe('texture-painted atlas text in a batched frame', () => {
  const run = (text: string, fill: Paint) => ({
    text, fontFamily: FAMILY, fontSize: FONT_SIZE, fontWeight: 400, fontStyle: 'normal',
    fill: { paint: fill }, letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
  });
  const WORLD_STRIPES = resolvePaintPattern({
    kind: 'hatch', color: '#ffffff', size: 16, lineWidth: 6,
    units: 'world',
  })!;

  it('draws in painter order between staged solids, and leaves solid text beside it solid', () => {
    const commands: DrawCommand[] = [
      // Under the text: staged before it, so its run has to drain first.
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 112, height: 52 }, fill: { paint: { color: '#ff0000' } } },
      {
        kind: 'text', x: 4, y: 4, align: 'left', style: { fontFamily: FAMILY, fontSize: FONT_SIZE },
        runs: [run('HH', WORLD_STRIPES), run('HH', { kind: 'solid', color: '#ffff00' })],
      } as DrawCommand,
      // Over the right half of the text: staged after it, so it must land on top.
      { kind: 'path', path: { kind: 'rect', x: 84, y: 0, width: 28, height: 52 }, fill: { paint: { color: '#00ff00' } } },
    ];
    const img = renderCommands(commands);
    const mask = renderCommands([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 112, height: 52 }, fill: { paint: { color: '#000000' } } },
      {
        kind: 'text', x: 4, y: 4, align: 'left', style: { fontFamily: FAMILY, fontSize: FONT_SIZE },
        runs: [run('HH', { color: '#ffffff' }), run('HH', { color: '#ffffff' })],
      } as DrawCommand,
    ]);
    const px = (x: number, y: number) => pixelAt(img, x + 0.5, y + 0.5, 1);
    const inMask = (x: number, y: number) => pixelAt(mask, x + 0.5, y + 0.5, 1)[0] >= 250;

    // Outside any glyph the red ground shows: the run holding it was drawn.
    expect(px(1, 1)).toEqual([255, 0, 0, 255]);

    let white = 0, red = 0, yellow = 0, other = 0, greenOver = 0;
    for (let y = 0; y < 52; y++) {
      for (let x = 0; x < 112; x++) {
        if (!inMask(x, y)) continue;
        const p = px(x, y);
        if (x >= 84) { if (p[0] === 0 && p[1] === 255 && p[2] === 0) greenOver++; else other++; continue; }
        if (p[0] === 255 && p[1] === 255 && p[2] === 255) white++;
        else if (p[0] === 255 && p[1] === 0 && p[2] === 0) red++;
        else if (p[0] === 255 && p[1] === 255 && p[2] === 0) yellow++;
      }
    }
    // The patterned run: stripes over the ground, and the ground in the gaps.
    expect(white).toBeGreaterThan(20);
    expect(red).toBeGreaterThan(20);
    // The solid run staged after it paints its own color.
    expect(yellow).toBeGreaterThan(20);
    // Everything under the last rect is the last rect.
    expect(greenOver).toBeGreaterThan(20);
    expect(other).toBe(0);
  });
});

/** The gradient's red-to-blue ramp as a mesh — a kind registered through
 *  `registerPaintKind`, which binds a program of its own. */
const MESH = asPaint(meshFromStops([
  { offset: 0, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' },
]));

/** A kind the kit knows nothing about: red left of world x = 56 and blue
 *  right of it, from a program only it registers. */
const SPLIT_X = 56;
const SPLIT = asPaint({ kind: 'test-split' });
const SPLIT_KIND: PaintKindEntry = {
  id: 'test-split',
  label: 'Split',
  seed: () => SPLIT,
  colorOf: () => undefined,
  programs: {
    'test:split': { glsl: {
      vert: `#version 300 es
in vec2 a_position;
uniform mat3 u_proj;
uniform mat3 u_model;
uniform mat3 u_worldInv;
out vec2 v_world;
void main() {
  vec3 screen = u_model * vec3(a_position, 1.0);
  gl_Position = vec4((u_proj * vec3(screen.xy, 1.0)).xy, 0.0, 1.0);
  v_world = (u_worldInv * vec3(screen.xy, 1.0)).xy;
}
`,
      frag: `#version 300 es
precision highp float;
in vec2 v_world;
uniform float u_split;
uniform float u_alpha;
out vec4 outColor;
void main() {
  vec3 c = v_world.x < u_split ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
  outColor = vec4(c * u_alpha, u_alpha);
}
`,
    } },
  },
  bind(ctx) {
    const inverse = ctx.spaceInverse('world');
    if (!inverse) return null;
    return { program: 'test:split', uniforms: { u_worldInv: inverse, u_split: SPLIT_X, u_alpha: ctx.alpha } };
  },
};

describe('a registered paint kind on text', () => {
  beforeAll(() => registerPaintKind(SPLIT_KIND));

  /** Solid ink in the left and right fifths of the text, at `scale`. */
  function sides(fill: Paint, scale: number, floor?: number): { left: number[][]; right: number[][] } {
    const img = renderNode(fill, scale);
    const mask = renderNode({ kind: 'solid', color: '#ffffff' }, scale);
    const ink = sharedInk(mask, scale, mask, scale, floor);
    const at = ([x, y]: [number, number]) => pixelAt(img, x, y, scale);
    return {
      left: ink.filter(([x]) => x < POSE.x + POSE.width * 0.2).map(at),
      right: ink.filter(([x]) => x > POSE.x + POSE.width * 0.8).map(at),
    };
  }

  it('paints a mesh gradient on 12px text rather than black', () => {
    // A 12px stem is about a pixel wide, so its antialiased band keeps most
    // of it short of full coverage; 200 still means "inside a glyph".
    const { left, right } = sides(MESH, 12 / FONT_SIZE, 200);
    expect(left.length).toBeGreaterThan(3);
    expect(right.length).toBeGreaterThan(3);
    for (const p of left) expect(p[0]).toBeGreaterThan(p[2] + 64);
    for (const p of right) expect(p[2]).toBeGreaterThan(p[0] + 64);
  });

  it('paints a kind registered outside the kit on atlas-tier text', () => {
    const { left, right } = sides(SPLIT, SDF_SCALE);
    expect(left.length).toBeGreaterThan(10);
    expect(right.length).toBeGreaterThan(10);
    for (const p of left) expect(p.slice(0, 3)).toEqual([255, 0, 0]);
    for (const p of right) expect(p.slice(0, 3)).toEqual([0, 0, 255]);
  });

  it.each([
    ['mesh-gradient', MESH],
    ['a consumer kind', SPLIT],
  ])('%s reads the same color at the same world point on either side of the threshold', (_name, fill) => {
    const sdf = renderNode(fill, SDF_SCALE);
    const outline = renderNode(fill, OUTLINE_SCALE);
    const ink = sharedInk(sdf, SDF_SCALE, outline, OUTLINE_SCALE)
      // A pixel straddling the split is the split's own edge on either grid.
      .filter(([x]) => Math.abs(x - SPLIT_X) > 1);
    expect(ink.length).toBeGreaterThan(100);
    const worst = Math.max(...ink.map(([x, y]) => rgbDistance(
      pixelAt(sdf, x, y, SDF_SCALE), pixelAt(outline, x, y, OUTLINE_SCALE))));
    expect(worst).toBeLessThanOrEqual(8);
  });

  it('paints the underline with the kind too', () => {
    const scene = createScene<TextData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({
      kind: 'mark', layer: 'main', pose: POSE,
      data: { text: TEXT, style: { fontFamily: FAMILY, fontSize: FONT_SIZE, underline: true }, fill: { paint: SPLIT } },
    });
    const img = renderSceneToPixels({ scene, sourceRect: SOURCE, scale: { x: 1, y: 1 } });
    const inked = (x: number, y: number) => pixelAt(img, x, y + 0.5, 1)[3] >= 128;
    let row = -1;
    for (let y = img.height - 1; y >= 0 && row < 0; y--) {
      if (inked(POSE.x + 4, y) && inked(POSE.x + 80, y)) row = y;
    }
    expect(row).toBeGreaterThan(0);
    expect(pixelAt(img, POSE.x + 4, row + 0.5, 1).slice(0, 3)).toEqual([255, 0, 0]);
    expect(pixelAt(img, POSE.x + 80, row + 0.5, 1).slice(0, 3)).toEqual([0, 0, 255]);
  });

  it('draws in painter order between staged solids and under a clip, leaving solid text beside it solid', () => {
    const run = (text: string, fill: Paint) => ({
      text, fontFamily: FAMILY, fontSize: FONT_SIZE, fontWeight: 400, fontStyle: 'normal',
      fill: { paint: fill }, letterSpacing: 0, underline: false, strikethrough: false, overline: false, baselineShift: 0,
    });
    const text = (a: Paint, b: Paint) => ({
      kind: 'text', x: 4, y: 4, align: 'left', style: { fontFamily: FAMILY, fontSize: FONT_SIZE },
      runs: [run('HH', a), run('HH', b)],
    }) as DrawCommand;
    // The clip leaves off the lower rows: the paint's own pass must not take
    // the stencil the glyphs are tested against with it.
    const CLIP_BOTTOM = 30;
    const img = renderCommands([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 112, height: 52 }, fill: { paint: { color: '#00ffff' } } },
      {
        kind: 'group',
        clip: { kind: 'rect', x: 0, y: 0, width: 112, height: CLIP_BOTTOM },
        children: [text(SPLIT, { kind: 'solid', color: '#ffff00' })],
      } as DrawCommand,
      { kind: 'path', path: { kind: 'rect', x: 84, y: 0, width: 28, height: 52 }, fill: { paint: { color: '#00ff00' } } },
    ]);
    const mask = renderCommands([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 112, height: 52 }, fill: { paint: { color: '#000000' } } },
      text({ color: '#ffffff' }, { color: '#ffffff' }),
    ]);
    const px = (x: number, y: number) => pixelAt(img, x + 0.5, y + 0.5, 1).join();
    const inMask = (x: number, y: number) => pixelAt(mask, x + 0.5, y + 0.5, 1)[0] >= 250;

    expect(px(1, 1)).toBe('0,255,255,255');
    const counts = new Map<string, number>();
    const bump = (k: string) => counts.set(k, (counts.get(k) ?? 0) + 1);
    for (let y = 0; y < 52; y++) {
      for (let x = 0; x < 112; x++) {
        if (!inMask(x, y)) continue;
        const p = px(x, y);
        if (x >= 84) bump(p === '0,255,0,255' ? 'green over' : 'other');
        else if (y >= CLIP_BOTTOM) bump(p === '0,255,255,255' ? 'clipped' : 'other');
        else if (p === '255,0,0,255') bump('red');
        else if (p === '255,255,0,255') bump('yellow');
      }
    }
    // The kind's run, which sits left of the split.
    expect(counts.get('red') ?? 0).toBeGreaterThan(20);
    // The solid run staged after it paints its own color.
    expect(counts.get('yellow') ?? 0).toBeGreaterThan(20);
    // Below the clip, the ground shows through every glyph.
    expect(counts.get('clipped') ?? 0).toBeGreaterThan(20);
    // Everything under the last rect is the last rect.
    expect(counts.get('green over') ?? 0).toBeGreaterThan(20);
    expect(counts.get('other') ?? 0).toBe(0);
  });

  it('lands in a group\'s effect buffer, not the frame under it', () => {
    // Red and blue trade places, so glyphs that escaped to the default
    // framebuffer would read unswapped.
    const swap = registerEffect('test:swap-rb', { glsl: `#version 300 es
precision highp float;
in vec2 v_uv;
uniform sampler2D u_source;
out vec4 outColor;
void main() { outColor = texture(u_source, v_uv).bgra; }
` });
    const scene = createScene<TextData, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({
      kind: 'mark', layer: 'main', pose: POSE,
      data: { text: TEXT, style: { fontFamily: FAMILY, fontSize: FONT_SIZE }, fill: { paint: SPLIT } },
    });
    const plain = renderSceneToPixels({ scene, sourceRect: SOURCE, scale: { x: SDF_SCALE, y: SDF_SCALE } });
    const img = renderSceneToPixels({
      scene, sourceRect: SOURCE, scale: { x: SDF_SCALE, y: SDF_SCALE },
      drawOne: (node, pose, view, ctx) => [{
        kind: 'group', effects: [{ program: swap }], children: defaultDrawOne(node, pose, view, ctx),
      }],
    });
    const ink = sharedInk(plain, SDF_SCALE, plain, SDF_SCALE);
    const left = ink.filter(([x]) => x < SPLIT_X - 8);
    expect(left.length).toBeGreaterThan(10);
    for (const [x, y] of left) expect(pixelAt(img, x, y, SDF_SCALE).slice(0, 3)).toEqual([0, 0, 255]);
  });
});
