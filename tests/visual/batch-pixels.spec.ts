/**
 * What a batched run actually paints, read back channel by channel.
 *
 * The rest of `tests/visual/` compares screenshots of the demos. This one
 * builds command lists by hand and reads the framebuffer, because the thing it
 * guards is invisible to a baseline: a run's *composition*. In every demo an
 * atlas quad covers its ground rect, so a ground that sampled the run's atlas
 * instead of the white texel never reaches a pixel a baseline samples.
 *
 * So these assert numbers, not likeness: a solid keeps its color whatever else
 * shares its draw, and a quad samples its own bitmap and no other. Both hold
 * however `draw.ts` decides to break runs.
 */
import { backend, test, expect, type Page } from './fixture';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

const W = 240;
const H = 80;

declare global {
  interface Window {
    /** A renderer on `canvas`, on `backend`. */
    openBatchRenderer(canvas: HTMLCanvasElement, w: number, h: number, backend: string): Promise<{
      renderer: any;
      gl: WebGL2RenderingContext | null;
      glRenderer: string;
    }>;
  }
}

/** Give the page `window.openBatchRenderer`. A WebGPU canvas goes in the
 *  document, where a canvas presents. */
async function installRendererOpener(page: Page): Promise<void> {
  await page.evaluate((root) => {
    window.openBatchRenderer = async (canvas, w, h, backend) => {
      const { WeaselRenderer, requestRendererDevice } = await import(
        /* @vite-ignore */ `/weasel/@fs${root}/packages/renderer/src/index.ts`
      );
      if (backend === 'webgpu') {
        const device: GPUDevice | null = await requestRendererDevice();
        if (!device) throw new Error('no WebGPU device');
        document.body.append(canvas);
        const info = device.adapterInfo;
        return {
          renderer: new WeaselRenderer({ gpu: { device, canvas }, width: w, height: h, dpr: 1 }),
          gl: null,
          glRenderer: `WebGPU ${info.vendor}/${info.architecture}/${info.description}`,
        };
      }
      const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, stencil: true });
      if (!gl) throw new Error('no WebGL2 context');
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const glRenderer = String(dbg
        ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER));
      return { renderer: new WeaselRenderer({ gl, canvas, width: w, height: h, dpr: 1 }), gl, glRenderer };
    };
  }, repoRoot);
}

/** One probe: a pixel to read and the straight-alpha RGB it must be. */
interface Probe {
  name: string;
  x: number;
  y: number;
  want: [number, number, number];
}

interface Case {
  name: string;
  probes: Probe[];
}

/** Channel slack. The batch path is exact arithmetic, so this covers rounding in
 *  the blend against the cleared framebuffer. A tint shows up as tens. */
const TOLERANCE = 2;

test('batched runs paint their own colors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto('/weasel/#animation');
  await page.waitForSelector('canvas');
  await installRendererOpener(page);

  const { cases, glRenderer } = await page.evaluate(
    async ({ root, w, h, backend }) => {
      const base = `/weasel/@fs${root}`;
      const { registerFont } = await import(
        /* @vite-ignore */ `${base}/packages/renderer/src/index.ts`
      );
      // Awaited, unlike the site's own registration: a probe that renders
      // before the atlas lands reads an empty box and passes.
      await registerFont(
        'probe', { weight: 400, style: 'normal' },
        '/weasel/inter/inter.json', '/weasel/inter/inter.png',
      );

      const identity = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const { renderer, gl, glRenderer } = await window.openBatchRenderer(canvas, w, h, backend);

      /** A flat opaque bitmap, so a quad drawn from the wrong texture reads as
       *  the wrong color rather than as a plausible neighboring texel. */
      async function flat(
        side: number, r: number, g: number, b: number,
      ): Promise<ImageBitmap> {
        const px = new ImageData(side, side);
        for (let p = 0; p < px.data.length; p += 4) {
          px.data[p] = r; px.data[p + 1] = g; px.data[p + 2] = b; px.data[p + 3] = 255;
        }
        return createImageBitmap(px);
      }

      const red = await flat(16, 255, 0, 0);
      const blue = await flat(16, 0, 0, 255);

      const rect = (x: number, y: number, size: number, color: string) => ({
        kind: 'path',
        path: { kind: 'rect', x, y, width: size, height: size },
        fill: { paint: { kind: 'solid', color } },
      });
      const quad = (image: ImageBitmap, x: number, y: number, size: number) => ({
        kind: 'image', image, x, y, width: size, height: size,
      });

      /** The last frame's pixels, rows bottom-up. */
      let px = new Uint8Array(0);

      /** One pixel, un-premultiplied. Y is flipped: the read runs from the bottom. */
      function read(x: number, y: number): [number, number, number] {
        const out = px.subarray(((h - 1 - y) * w + x) * 4);
        const a = out[3] / 255;
        if (a === 0) return [0, 0, 0];
        return [
          Math.round(out[0] / a), Math.round(out[1] / a), Math.round(out[2] / a),
        ];
      }

      const stops = (a: string, b: string) =>
        [{ offset: 0, color: a }, { offset: 1, color: b }];
      /** A rect filled left-to-right by a linear gradient between `x0` and `x1`. */
      const gradRect = (
        x: number, y: number, size: number,
        x0: number, x1: number, ramp: { offset: number; color: string }[],
      ) => ({
        kind: 'path',
        path: { kind: 'rect', x, y, width: size, height: size },
        fill: {
          paint: {
            kind: 'linear-gradient',
            from: { x: x0, y: 0 }, to: { x: x1, y: 0 },
            stops: ramp,
          },
        },
      });

      /** Centers sit on a half-pixel so a probe lands exactly on an axis: at
       *  `dy = 0` a conic gradient is on its own seam, where `fract` sends one
       *  side to 0 and the other to 1. */
      const radialRect = (
        x: number, y: number, size: number,
        cx: number, cy: number, radius: number,
        ramp: { offset: number; color: string }[],
      ) => ({
        kind: 'path',
        path: { kind: 'rect', x, y, width: size, height: size },
        fill: { paint: { kind: 'radial-gradient', center: { x: cx, y: cy }, radius, stops: ramp } },
      });
      const conicRect = (
        x: number, y: number, size: number,
        cx: number, cy: number, angle: number,
        ramp: { offset: number; color: string }[],
      ) => ({
        kind: 'path',
        path: { kind: 'rect', x, y, width: size, height: size },
        fill: { paint: { kind: 'conic-gradient', center: { x: cx, y: cy }, angle, stops: ramp } },
      });

      const label = (text: string, x: number, y: number, size: number, color: string) => ({
        kind: 'text', x, y,
        runs: [{
          text, fontFamily: 'probe', fontSize: size, fontWeight: 400,
          fontStyle: 'normal', fill: { paint: { kind: 'solid', color } },
          letterSpacing: 0,
          underline: false, strikethrough: false, overline: false, baselineShift: 0,
        }],
        maxWidth: Infinity, align: 'left', style: {},
      });

      /**
       * The straight-alpha color of the most opaque pixel in a box. Where a
       * glyph's ink lands inside its box depends on the face, so a fixed probe
       * point is a coin flip.
       */
      function inkIn(x0: number, y0: number, x1: number, y1: number): [number, number, number] {
        let best = -1;
        let at = 0;
        for (let row = h - y1; row < h - y0; row++) {
          for (let p = (row * w + x0) * 4; p < (row * w + x1) * 4; p += 4) {
            if (px[p + 3] > best) { best = px[p + 3]; at = p; }
          }
        }
        if (best <= 0) return [0, 0, 0];
        const a = best / 255;
        return [
          Math.round(px[at] / a), Math.round(px[at + 1] / a), Math.round(px[at + 2] / a),
        ];
      }

      const cases: { name: string; probes: unknown[] }[] = [];

      /** Render one frame and read its probes before the next one is drawn. */
      async function frame(
        name: string,
        commands: unknown[],
        probes: { name: string; x: number; y: number; want: [number, number, number] }[],
      ): Promise<void> {
        gl?.clearColor(0, 0, 0, 0);
        gl?.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        renderer.render(commands, identity);
        px = await window.weaselCanvasPixels(canvas);
        cases.push({
          name,
          probes: probes.map((p) => ({ ...p, got: read(p.x, p.y) })),
        });
      }

      // The quad is beside the rect rather than over it, so the ground shows.
      await frame('solid beside a quad', [rect(8, 8, 32, '#ffffff'), quad(red, 56, 8, 32)], [
        { name: 'white ground', x: 24, y: 24, want: [255, 255, 255] },
        { name: 'red quad', x: 72, y: 24, want: [255, 0, 0] },
      ]);

      // Order reversed, so the run adopts its bitmap before the solid joins
      // rather than after.
      await frame('quad before solid', [quad(red, 8, 8, 32), rect(56, 8, 32, '#ffffff')], [
        { name: 'red quad', x: 24, y: 24, want: [255, 0, 0] },
        { name: 'white ground', x: 72, y: 24, want: [255, 255, 255] },
      ]);

      await frame('two bitmaps and a ground per cell', [
        rect(8, 8, 32, '#ffffff'), quad(red, 8, 8, 16), quad(blue, 24, 24, 16),
        rect(56, 8, 32, '#ffffff'), quad(red, 56, 8, 16), quad(blue, 72, 24, 16),
      ], [
        { name: 'cell 1 art', x: 12, y: 12, want: [255, 0, 0] },
        { name: 'cell 1 badge', x: 32, y: 32, want: [0, 0, 255] },
        { name: 'cell 1 ground', x: 36, y: 12, want: [255, 255, 255] },
        { name: 'cell 2 art', x: 60, y: 12, want: [255, 0, 0] },
        { name: 'cell 2 badge', x: 80, y: 32, want: [0, 0, 255] },
        { name: 'cell 2 ground', x: 84, y: 12, want: [255, 255, 255] },
      ]);

      // A solid between two draws of the same bitmap: the run breaks and
      // reopens around it, so the second quad must not inherit anything.
      await frame('same bitmap either side of a solid', [
        quad(blue, 8, 8, 32), rect(56, 8, 32, '#ffffff'), quad(blue, 104, 8, 32),
      ], [
        { name: 'first quad', x: 24, y: 24, want: [0, 0, 255] },
        { name: 'ground', x: 72, y: 24, want: [255, 255, 255] },
        { name: 'second quad', x: 120, y: 24, want: [0, 0, 255] },
      ]);

      // A label between a ground and a bitmap, all in one run. The glyph's
      // atlas takes a slot, and neither neighbour may sample it.
      await frame('solid and quad beside a label', [
        rect(4, 8, 32, '#ffffff'),
        label('H', 44, 4, 64, '#ff0000'),
        quad(blue, 100, 8, 32),
      ], [
        { name: 'white ground', x: 20, y: 24, want: [255, 255, 255] },
        { name: 'blue quad', x: 116, y: 24, want: [0, 0, 255] },
      ]);
      cases[cases.length - 1].probes.push({
        name: 'red glyph', x: 44, y: 4, want: [255, 0, 0], got: inkIn(40, 4, 96, 72),
      });

      // The label first, so the run adopts the atlas before anything else joins.
      await frame('label before a solid', [
        label('H', 4, 4, 64, '#ff0000'),
        rect(60, 8, 32, '#ffffff'),
      ], [
        { name: 'white ground', x: 76, y: 24, want: [255, 255, 255] },
      ]);
      cases[cases.length - 1].probes.push({
        name: 'red glyph', x: 4, y: 4, want: [255, 0, 0], got: inkIn(0, 4, 56, 72),
      });

      // A gradient joins the run as a quad off the ramp atlas, a texture in a
      // slot exactly as a bitmap is. Flat ramps, so a wrong texture reads as a
      // wrong color.
      await frame('solid and quad beside a gradient', [
        rect(8, 8, 32, '#ffffff'),
        gradRect(56, 8, 32, 56, 88, stops('#00ff00', '#00ff00')),
        quad(blue, 104, 8, 32),
      ], [
        { name: 'white ground', x: 24, y: 24, want: [255, 255, 255] },
        { name: 'green gradient', x: 72, y: 24, want: [0, 255, 0] },
        { name: 'blue quad', x: 120, y: 24, want: [0, 0, 255] },
      ]);

      // Two ramps in one run, which is the atlas's own hazard: they share a
      // texture slot and are told apart only by the row each vertex names.
      await frame('two gradients and a ground in one run', [
        gradRect(8, 8, 32, 8, 40, stops('#00ff00', '#00ff00')),
        rect(56, 8, 32, '#ffffff'),
        gradRect(104, 8, 32, 104, 136, stops('#ff00ff', '#ff00ff')),
      ], [
        { name: 'green gradient', x: 24, y: 24, want: [0, 255, 0] },
        { name: 'white ground', x: 72, y: 24, want: [255, 255, 255] },
        { name: 'magenta gradient', x: 120, y: 24, want: [255, 0, 255] },
      ]);

      // The ramp position rides the vertices, so this is where a fold that
      // reversed or rescaled it shows up. The rect runs past both ends of the
      // ramp, and those clamp to the end texels exactly.
      await frame('a gradient runs the way it was pointed', [
        gradRect(8, 8, 64, 24, 56, stops('#ff0000', '#0000ff')),
      ], [
        { name: 'before the ramp', x: 12, y: 24, want: [255, 0, 0] },
        // A pixel is sampled at its center, so x=40 is 16.5 of the way along a
        // ramp 32 wide — 0.5156, and 255 × (1 − 0.5156) is 123.5. The clamped
        // ends cannot catch a fold that rescaled the ramp; this one can.
        { name: 'just past halfway', x: 40, y: 24, want: [124, 0, 131] },
        { name: 'past the ramp', x: 68, y: 24, want: [0, 0, 255] },
      ]);

      // Radial and conic gradients carry a gradient-space coordinate the shader
      // turns into a ramp position, so unlike the flat cases above these read
      // the arithmetic as well as the composition.
      await frame('a radial and a conic beside a ground', [
        rect(8, 8, 32, '#ffffff'),
        radialRect(56, 8, 32, 72.5, 24.5, 8, stops('#ff0000', '#0000ff')),
        conicRect(104, 8, 32, 120.5, 24.5, 0, stops('#ff0000', '#0000ff')),
      ], [
        { name: 'white ground', x: 20, y: 24, want: [255, 255, 255] },
        // Dead center: no distance at all, so the ramp's first texel.
        { name: 'radial center', x: 72, y: 24, want: [255, 0, 0] },
        // Four of eight units out.
        { name: 'radial halfway', x: 72, y: 28, want: [128, 0, 127] },
        // Twelve of eight, which the atlas clamps to the last texel.
        { name: 'radial past its edge', x: 72, y: 36, want: [0, 0, 255] },
        // A quarter turn from the seam, screen y being down.
        { name: 'conic quarter turn', x: 120, y: 36, want: [191, 0, 64] },
        { name: 'conic three quarters', x: 120, y: 12, want: [64, 0, 191] },
      ]);

      // The angle is folded into the coordinate on the CPU rather than
      // subtracted from an arctangent in the shader, so these are what catch a
      // turn going the wrong way. Two angles, because at a quarter turn the
      // cosine terms vanish and at none the sine terms do — a wrong
      // coefficient hides in whichever one it is not in.
      await frame('a conic turned by its angle', [
        conicRect(8, 8, 32, 24.5, 24.5, Math.PI / 2, stops('#ff0000', '#0000ff')),
        conicRect(56, 8, 32, 72.5, 24.5, Math.PI / 4, stops('#ff0000', '#0000ff')),
      ], [
        { name: 'quarter: right', x: 36, y: 24, want: [64, 0, 191] },
        { name: 'quarter: left', x: 12, y: 24, want: [191, 0, 64] },
        { name: 'eighth: right', x: 84, y: 24, want: [32, 0, 223] },
      ]);

      // The ramp atlas sits in the last slot, not the next free one, and the
      // radial and conic arm fetches it from there. Two bitmaps take the slots
      // below it in the same run, so a fetch from the wrong unit reads red or blue.
      await frame('a radial and a conic after two bitmaps', [
        quad(red, 8, 8, 32),
        quad(blue, 56, 8, 32),
        radialRect(104, 8, 32, 120.5, 24.5, 8, stops('#00ff00', '#ff00ff')),
        conicRect(152, 8, 32, 168.5, 24.5, 0, stops('#00ff00', '#ff00ff')),
      ], [
        { name: 'red quad', x: 24, y: 24, want: [255, 0, 0] },
        { name: 'blue quad', x: 72, y: 24, want: [0, 0, 255] },
        { name: 'radial center', x: 120, y: 24, want: [0, 255, 0] },
        { name: 'radial past its edge', x: 120, y: 36, want: [255, 0, 255] },
        { name: 'conic quarter turn', x: 168, y: 36, want: [64, 191, 64] },
      ]);

      return { cases, glRenderer };
    },
    { root: repoRoot, w: W, h: H, backend },
  );

  console.log(`\nBatch pixels — ${W}x${H} on ${glRenderer}\n`);

  const failures: string[] = [];
  for (const c of cases as unknown as (Case & { probes: (Probe & { got: number[] })[] })[]) {
    console.log(`  ${c.name}`);
    for (const p of c.probes) {
      const off = Math.max(...p.want.map((wv, i) => Math.abs(wv - p.got[i])));
      const ok = off <= TOLERANCE;
      console.log(
        `    ${ok ? 'ok  ' : 'FAIL'} ${p.name.padEnd(16)}`
        + ` want ${p.want.map((v) => String(v).padStart(3)).join(',')}`
        + `  got ${p.got.map((v) => String(v).padStart(3)).join(',')}`
        + `  off ${String(off).padStart(3)}`,
      );
      if (!ok) failures.push(`${c.name} / ${p.name}: want ${p.want} got ${p.got}`);
    }
  }
  console.log('');

  expect(errors, errors.join('\n')).toEqual([]);
  expect(failures, failures.join('\n')).toEqual([]);
});

/**
 * A rect clip is cut on the CPU rather than written to the stencil, so content
 * inside it shares a run with content outside. This renders one scene twice —
 * clipped by rects, and by the same squares as polygons, which only the
 * stencil can express — and compares the two framebuffers channel by channel.
 * A triangle crossing a clip edge is refused the cut and goes through the
 * stencil, and an even-odd child forces the rect clip onto the stencil
 * part-way through, which is the mixed state where a run crosses a clip that
 * holds a bit.
 *
 * Within `TOLERANCE`, not exact: a cut corner's UV is interpolated on the CPU,
 * and a filtered texel near a rounding boundary lands one level apart. A
 * coverage difference — a lost or gained MSAA sample on an edge — is a quarter
 * of the color step, far outside it.
 */
test('a rect clip cut on the CPU paints what the stencil would', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

  await page.goto('/weasel/#animation');
  await page.waitForSelector('canvas');
  await installRendererOpener(page);

  const result = await page.evaluate(async ({ root, w, h, backend, tolerance: TOLERANCE_IN_PAGE }) => {
    const base = `/weasel/@fs${root}`;
    const { registerFont } = await import(
      /* @vite-ignore */ `${base}/packages/renderer/src/index.ts`
    );
    const { PATH_M, PATH_L, PATH_Z } = await import(/* @vite-ignore */ `${base}/packages/geom/src/commands.ts`);
    await registerFont(
      'probe', { weight: 400, style: 'normal' },
      '/weasel/inter/inter.json', '/weasel/inter/inter.png',
    );
    const identity = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const { renderer, gl } = await window.openBatchRenderer(canvas, w, h, backend);

    const px = new ImageData(16, 16);
    for (let p = 0; p < px.data.length; p += 4) {
      px.data[p] = (p >> 2) % 16 < 8 ? 255 : 0; px.data[p + 1] = 64; px.data[p + 2] = 200; px.data[p + 3] = 255;
    }
    const bitmap = await createImageBitmap(px);

    const rect = (x: number, y: number, wd: number, ht: number, color: string) => ({
      kind: 'path', path: { kind: 'rect', x, y, width: wd, height: ht }, fill: { paint: { kind: 'solid', color } },
    });
    const tri = (x: number, y: number, s: number, color: string) => ({
      kind: 'path',
      path: {
        kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_Z]),
        coords: new Float32Array([x, y, x + s, y + s * 0.4, x + s * 0.2, y + s]), fillRule: 'nonzero',
      },
      fill: { paint: { kind: 'solid', color } },
    });
    const grad = (x: number, y: number, s: number) => ({
      kind: 'path', path: { kind: 'rect', x, y, width: s, height: s },
      fill: {
        paint: {
          kind: 'linear-gradient', from: { x, y: 0 }, to: { x: x + s, y: 0 },
          stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#00ffff' }],
        },
      },
    });
    const label = (text: string, x: number, y: number) => ({
      kind: 'text', x, y,
      runs: [{
        text, fontFamily: 'probe', fontSize: 28, fontWeight: 400, fontStyle: 'normal',
        fill: { paint: { kind: 'solid', color: '#ffee00' } }, letterSpacing: 0,
        underline: true, strikethrough: false, overline: false, baselineShift: 0,
      }],
      maxWidth: Infinity, align: 'left', style: {},
    });
    const vcolor = (x: number, y: number) => ({
      kind: 'path', path: { kind: 'rect', x, y, width: 30, height: 30 },
      fill: { paint: { kind: 'solid', color: '#ffffff' } },
      vertexColors: [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1],
    });
    /** A contour of no area along its first edge, 1026 edges back and forth,
     *  keeps it on the stencil: past what the tessellator resolves
     *  (`MAX_EVENODD_RESOLVE_WORK`), where any other even-odd fill joins the run. */
    const evenOdd = (x: number, y: number, s: number, color: string) => {
      const t = tri(x, y, s, color);
      const pad: number[] = [];
      for (let k = 0; k <= 1026; k++) pad.push(...(k % 2 ? [x + s, y + s * 0.4] : [x, y]));
      const coords = new Float32Array([...t.path.coords, ...pad]);
      const commands = new Uint8Array([...t.path.commands, PATH_M, ...new Array(1026).fill(PATH_L), PATH_Z]);
      return { ...t, path: { ...t.path, commands, coords, fillRule: 'evenodd' } };
    };

    /** The clip, as the CPU path takes it or as only the stencil can. */
    const clip = (asPolygon: boolean, x: number, y: number, wd: number, ht: number) => (asPolygon
      ? {
        kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]),
        coords: new Float32Array([x, y, x + wd, y, x + wd, y + ht, x, y + ht]), fillRule: 'nonzero',
      }
      : { kind: 'rect', x, y, width: wd, height: ht });

    const scene = (asPolygon: boolean) => [
      rect(0, 0, w, h, '#202020'),
      {
        kind: 'group', clip: clip(asPolygon, 10.3, 6.7, 100.6, 60.2),
        children: [
          rect(0, 0, 60, 40, '#3366cc'),
          { kind: 'image', image: bitmap, x: 40, y: 20, w: 90, h: 50 },
          grad(80, 0, 40),
          tri(4, 30, 50, '#cc6633'),
          vcolor(15, 10),
          label('Hg', 70, 30),
        ],
      },
      {
        kind: 'group', transform: new Float32Array([1.5, 0, 0, 0, 1.25, 0, 120.4, 3.2, 1]),
        clip: clip(asPolygon, 4.1, 2.9, 60.3, 40.6),
        children: [
          {
            kind: 'group', clip: clip(asPolygon, 20.2, 10.5, 70, 70),
            children: [rect(0, 0, 80, 80, '#66cc33'), grad(30, 20, 40)],
          },
          rect(0, 30, 20, 30, '#cc33aa'),
        ],
      },
      {
        kind: 'group', clip: clip(asPolygon, 230.5, 10.25, 50.5, 50.5),
        children: [rect(220, 0, 40, 40, '#3399ff'), evenOdd(240, 20, 30, '#aa44ff'), rect(250, 40, 40, 40, '#ff9933')],
      },
      rect(300, 20, 20, 20, '#ffffff'),
    ];

    const W2 = w;
    // Where the shader decides no hulls, a convex clip and a slanted edge across
    // a rect clip are cut on the CPU too, to within a sample on the edge
    // (planeClip.browser.test.ts). Off here, so the polygons go on the stencil
    // and the triangle is refused the cut, which is what this compares.
    const { rendererParts } = await import(/* @vite-ignore */ `${base}/packages/renderer/src/rendererParts.ts`);
    Object.defineProperty(rendererParts(renderer).batchVariants, 'cuts', { value: false });
    async function draw(asPolygon: boolean): Promise<{ pixels: Uint8Array; draws: number }> {
      gl?.clearColor(0, 0, 0, 0);
      gl?.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      renderer.render(scene(asPolygon), identity);
      const pixels = await window.weaselCanvasPixels(canvas);
      return { pixels, draws: renderer.lastFrameStats().drawCalls };
    }
    const cut = await draw(false);
    const stencil = await draw(true);
    let differ = 0;
    let worst = 0;
    let firstAt = -1;
    const samples: string[] = [];
    for (let i = 0; i < cut.pixels.length; i++) {
      const d = Math.abs(cut.pixels[i] - stencil.pixels[i]);
      if (d > 0) {
        differ++;
        if (firstAt < 0) firstAt = i;
        if (d > TOLERANCE_IN_PAGE) {
          const p = i - (i % 4);
          if (samples.length < 20) {
            samples.push(`(${(p >> 2) % W2},${h - 1 - Math.floor((p >> 2) / W2)}) cut ${Array.from(cut.pixels.slice(p, p + 4))} stencil ${Array.from(stencil.pixels.slice(p, p + 4))}`);
          }
        }
      }
      if (d > worst) worst = d;
    }

    let painted = 0;
    for (let i = 3; i < cut.pixels.length; i += 4) if (cut.pixels[i] !== 0) painted++;
    return {
      differ, worst, painted, cutDraws: cut.draws, stencilDraws: stencil.draws, samples,
      firstAt: firstAt < 0 ? null : { x: (firstAt >> 2) % W2, y: h - 1 - Math.floor((firstAt >> 2) / W2) },
    };
  }, { root: repoRoot, w: 340, h: 90, backend, tolerance: TOLERANCE });

  console.log(`\nRect clip, cut against stencil: ${result.differ} channels differ (worst ${result.worst}), `
    + `first at ${JSON.stringify(result.firstAt)}; draws ${result.cutDraws} cut, ${result.stencilDraws} stencil\n`);
  for (const line of result.samples) console.log(`  ${line}`);

  expect(errors, errors.join('\n')).toEqual([]);
  // The premise: the rect scene really took the CPU path and the polygon one
  // did not, or the comparison is a scene against itself.
  expect(result.cutDraws).toBeLessThan(result.stencilDraws);
  expect(result.painted).toBeGreaterThan(1000);
  expect(result.worst, `first difference at ${JSON.stringify(result.firstAt)}`).toBeLessThanOrEqual(TOLERANCE);
});
