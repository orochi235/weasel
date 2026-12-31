import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandPaint } from '@weasel-js/paint';
import type { ResolvedRun } from '@weasel-js/text';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetPaintKindsForTests } from '@weasel-js/paint-kinds/test-seams';
import { getPaintKind, registerPaintKindLoader } from '@weasel-js/paint-kinds';
import { createScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import type { RectPose } from 'core/scene/posing/composePose';
import type { DrawCommand } from '@weasel-js/renderer';
import { getImageBitmap, imageStatus, type ImageRasterSize } from '@weasel-js/renderer';
import { registerMarker } from '@weasel-js/stroke';
import { pathFromD } from '@weasel-js/geom';
import type { RenderDiagnostic } from './renderDiagnostics';
import { __setImageLoaderForTests, _resetImageCacheForTests } from '@weasel-js/renderer/test-seams';
import { warmRender } from './renderSceneToPixels';
import { renderNeeds } from '../frame/renderNeeds';

beforeEach(() => {
  _resetPaintKindsForTests();
  _resetFontRegistryForTests();
});
afterEach(() => {
  vi.restoreAllMocks();
  _resetPaintKindsForTests();
  _resetFontRegistryForTests();
});

function run(fontFamily: string, fontWeight = 400, fontStyle: 'normal' | 'italic' = 'normal', fill?: CommandPaint): ResolvedRun {
  return {
    text: 'Hi', fontFamily, fontSize: 12, fontWeight, fontStyle,
    fill: { paint: fill ?? { kind: 'solid', color: '#000' } },
  } as ResolvedRun;
}

const mesh = { kind: 'mesh-gradient', patches: [] } as unknown as CommandPaint;

/** Text in two families, and a mesh fill two groups down. */
const COMMANDS: DrawCommand[] = [
  { kind: 'text', x: 0, y: 0, style: {} as never, runs: [run('serif'), run('mono', 700, 'italic')] },
  {
    kind: 'group',
    children: [{
      kind: 'group',
      children: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: mesh } }],
    }],
  },
];

/** Every fetch is served; `/broken.*` fails. */
function stubFetch(): ReturnType<typeof vi.fn> {
  const fetch = vi.fn(async (url: string) => {
    if (url.startsWith('/broken')) throw new Error('offline');
    return url.endsWith('.json')
      ? { ok: true, json: async () => FIXTURE_FONT }
      : { ok: true, blob: async () => new Blob(['PNG'], { type: 'image/png' }) };
  });
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 512, height: 512, close() {} })));
  return fetch;
}

/** A container holding a node that draws `COMMANDS`, so the fonts and kinds
 *  arrive through the scene walk's nesting. */
function sceneArgs() {
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const scene = createScene<null, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      { id: asNodeId('box'), kind: 'group', layer: 'main', pose, data: null },
      { id: asNodeId('art'), kind: 'mark', layer: 'main', pose, data: null, parent: asNodeId('box') },
    ],
  });
  return {
    scene,
    sourceRect: pose,
    scale: { x: 1, y: 1 },
    drawOne: (node: { id: string }) => (node.id === 'art' ? COMMANDS : []),
  };
}

describe('renderNeeds', () => {
  it('lists each face text is set in, and each paint kind, through nested groups', () => {
    expect(renderNeeds(COMMANDS)).toEqual({
      fonts: [
        { family: 'serif', weight: 400, style: 'normal' },
        { family: 'mono', weight: 700, style: 'italic' },
      ],
      paintKinds: ['solid', 'mesh-gradient'],
      images: [],
    });
  });

  it('lists the picture each image pattern tiles', () => {
    const tiled = { kind: 'image', src: 'tile.png' } as unknown as CommandPaint;
    const needs = renderNeeds([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: tiled } }]);
    expect(needs.images).toEqual(['tile.png']);
  });

  it('reads the paint of a stroke and of a text run', () => {
    const needs = renderNeeds([
      { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, stroke: { paint: mesh } },
      { kind: 'text', x: 0, y: 0, style: {} as never, runs: [run('serif', 400, 'normal', { kind: 'late' } as never)] },
    ]);
    expect(needs.paintKinds).toEqual(['mesh-gradient', 'late']);
  });
});

describe('warmRender', () => {
  it('loads a paint kind declared lazily', async () => {
    const load = vi.fn(async () => ({ ...getPaintKind('solid')!, id: 'test-late', label: 'Late' }));
    registerPaintKindLoader('test-late', load);
    await warmRender();
    expect(load).toHaveBeenCalledTimes(1);
    expect(getPaintKind('test-late')?.label).toBe('Late');
  });

  it('starts a font registered lazily and waits for it to settle', async () => {
    let land!: () => void;
    const fetched = new Promise<void>((r) => { land = r; });
    const fetch = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      await fetched;
      throw new Error('offline');
    });
    void registerFont('late', {}, '/l.json', '/l.png', { lazy: true }).catch(() => {});
    let settled = false;
    const warm = warmRender().catch(() => {}).finally(() => { settled = true; });
    await Promise.resolve();
    expect(fetch).toHaveBeenCalled();
    expect(settled).toBe(false);
    land();
    await warm;
    expect(settled).toBe(true);
  });

  it('rejects for a family nothing registered', async () => {
    await expect(warmRender({ families: ['nope'] })).rejects.toThrow(/nope/);
  });

  describe('scoped to a render', () => {
    it('loads the faces and kinds the render draws, and nothing else', async () => {
      const fetch = stubFetch();
      void registerFont('serif', {}, '/serif.json', '/serif.png', { lazy: true });
      void registerFont('mono', { weight: 700, style: 'italic' }, '/mono.json', '/mono.png', { lazy: true });
      registerFont('broken', {}, '/broken.json', '/broken.png', { lazy: true }).catch(() => {});
      const unused = vi.fn(async () => ({ ...getPaintKind('solid')!, id: 'test-unused' }));
      registerPaintKindLoader('test-unused', unused);

      await warmRender({ render: sceneArgs() });

      expect(fetch.mock.calls.map(([url]) => url).sort())
        .toEqual(['/mono.json', '/mono.png', '/serif.json', '/serif.png']);
      expect(getPaintKind('mesh-gradient')).toBeDefined();
      expect(unused).not.toHaveBeenCalled();
    });

    it('rejects when a face the render sets text in fails to load', async () => {
      stubFetch();
      registerFont('serif', {}, '/broken.json', '/broken.png', { lazy: true }).catch(() => {});
      await expect(warmRender({ render: sceneArgs() })).rejects.toThrow(/serif/);
    });

    it('rejects, rather than throws, for a render the renderer would refuse', async () => {
      const bad = { ...sceneArgs(), scale: { x: 0, y: 1 } };
      let result: Promise<void> | undefined;
      expect(() => { result = warmRender({ render: bad }); }).not.toThrow();
      await expect(result).rejects.toThrow(/scale\.x/);
    });

    it('takes commands already built', async () => {
      const fetch = stubFetch();
      void registerFont('serif', {}, '/serif.json', '/serif.png', { lazy: true });
      void registerFont('other', {}, '/other.json', '/other.png', { lazy: true });
      await warmRender({ commands: [COMMANDS[0]] });
      expect(fetch.mock.calls.map(([url]) => url)).toEqual(['/serif.json', '/serif.png']);
    });

    it('lets an explicit list replace what it derived', async () => {
      const fetch = stubFetch();
      void registerFont('serif', {}, '/serif.json', '/serif.png', { lazy: true });
      await warmRender({ render: sceneArgs(), families: [], paintKinds: [] });
      expect(fetch).not.toHaveBeenCalled();
      expect(getPaintKind('mesh-gradient')).toBeUndefined();
    });
  });

  describe('with images', () => {
    beforeEach(() => _resetImageCacheForTests());
    afterEach(() => _resetImageCacheForTests());

    const raster = (size?: ImageRasterSize) => ({ width: size?.width ?? 10, height: size?.height ?? 10, close() {} }) as ImageBitmap;

    function imageScene(src: string) {
      const pose = { x: 0, y: 0, width: 40, height: 40 };
      const scene = createScene<{ image: { src: string } }, 'main', RectPose>({
        systemLayers: [{ id: 'main' }],
        initial: [{ id: asNodeId('pic'), kind: 'mark', layer: 'main', pose, data: { image: { src } } }],
      });
      return { scene, sourceRect: pose, scale: { x: 1, y: 1 } };
    }

    it('waits for the pictures the render draws to decode', async () => {
      let land!: () => void;
      const landed = new Promise<void>((r) => { land = r; });
      __setImageLoaderForTests(async (_src, size) => { await landed; return raster(size); });
      let settled = false;
      const warm = warmRender({ render: imageScene('photo.png') }).then(() => { settled = true; });
      await new Promise((r) => setTimeout(r, 0));
      expect(settled).toBe(false);
      land();
      await warm;
      expect(imageStatus('photo.png')).toBe('ready');
    });

    it('waits for an SVG to raster at the size the render draws it', async () => {
      __setImageLoaderForTests(async (_src, size) => raster(size));
      await warmRender({ render: imageScene('logo.svg') });
      expect(getImageBitmap('logo.svg')?.width).toBe(40);
    });

    it('does not wait on a load of a picture the render does not draw', async () => {
      __setImageLoaderForTests((src, size) => (src === 'slow.png' ? new Promise<ImageBitmap>(() => {}) : Promise.resolve(raster(size))));
      getImageBitmap('slow.png');
      expect(imageStatus('slow.png')).toBe('loading');
      await warmRender({ commands: [{ kind: 'text', x: 0, y: 0, style: {} as never, runs: [] }], families: [], paintKinds: [] });
      await warmRender({ render: imageScene('logo.svg'), families: [], paintKinds: [] });
      expect(getImageBitmap('logo.svg')?.width).toBe(40);
      expect(imageStatus('slow.png')).toBe('loading');
    });

    /** A render whose one node draws what `draw` answers, asked again on every plan. */
    function drawnBy(draw: () => DrawCommand[]) {
      const pose = { x: 0, y: 0, width: 40, height: 40 };
      const scene = createScene<null, 'main', RectPose>({
        systemLayers: [{ id: 'main' }],
        initial: [{ id: asNodeId('art'), kind: 'mark', layer: 'main', pose, data: null }],
      });
      return { scene, sourceRect: pose, scale: { x: 1, y: 1 }, drawOne: () => draw() };
    }

    const square: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: { kind: 'solid', color: '#000' } } };

    it('waits for a picture a painter asks for only once its paint kind has loaded', async () => {
      __setImageLoaderForTests(async (_src, size) => raster(size));
      registerPaintKindLoader('test-late', async () => ({ ...getPaintKind('solid')!, id: 'test-late' }));
      const late = { kind: 'test-late', color: '#000' } as unknown as CommandPaint;
      const render = drawnBy(() => {
        if (getPaintKind('test-late')) getImageBitmap('after-kind.png');
        return [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { paint: late } }];
      });
      await warmRender({ render, families: [] });
      expect(imageStatus('after-kind.png')).toBe('ready');
    });

    it('plans no more than once when nothing had to load', async () => {
      __setImageLoaderForTests(async (_src, size) => raster(size));
      let plans = 0;
      await warmRender({ render: drawnBy(() => { plans++; return [square]; }) });
      expect(plans).toBe(1);
    });

    it('reports from its last plan only, so a loss the first plan had and a later one does not is not reported', async () => {
      let land!: () => void;
      const landed = new Promise<void>((r) => { land = r; });
      __setImageLoaderForTests(async (_src, size) => { await landed; return raster(size); });
      const head = { kind: 'path', path: pathFromD('M0 0 L10 0'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 1, markerEnd: 'warm-late-head' } } as DrawCommand;
      const heard: RenderDiagnostic[] = [];
      const warm = warmRender({
        render: drawnBy(() => { getImageBitmap('slow.png'); return [head]; }), families: [], report: (d) => heard.push(d),
      });
      await new Promise((r) => setTimeout(r, 0));
      const drop = registerMarker({ id: 'warm-late-head', path: () => pathFromD('M0 0 L-1 1 L-1 -1 Z') });
      land();
      await warm;
      drop();
      expect(heard).toEqual([]);
    });

    it('waits for the picture an image pattern tiles', async () => {
      __setImageLoaderForTests(async (_src, size) => raster(size));
      const tiled = { kind: 'image', src: 'tile.png' } as unknown as CommandPaint;
      await warmRender({ commands: [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 1, height: 1 }, fill: { paint: tiled } }] });
      expect(imageStatus('tile.png')).toBe('ready');
    });
  });
});
