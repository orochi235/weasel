import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { registerFont } from '@weasel-js/font';
import { withDiagramRegistry } from './edge';
import { installFaceRemeasure, remeasureText } from './faceRemeasure';
import { diagramScene, type DiagramData } from './fromData';
import { offPageTagLook, offPageTagSize, offPageTagSpec } from './offPage/tag';
import { rendererMeasure } from './rendererMeasure';
import { DIAGRAM_THEMES } from './theme/themes';

/** Two glyphs, wide enough that a body sized without them is visibly too small. */
const FACE = {
  info: { face: 'Lazy', size: 32 },
  common: { lineHeight: 38, base: 29, scaleW: 512, scaleH: 512 },
  chars: [
    { id: 65, x: 0, y: 0, width: 22, height: 28, xoffset: 1, yoffset: 4, xadvance: 40, page: 0 },
    { id: 66, x: 24, y: 0, width: 20, height: 28, xoffset: 2, yoffset: 4, xadvance: 40, page: 0 },
  ],
  kernings: [],
};

/** Serves the face's files, holding the metrics back until `land` is called. */
function heldFace(): { land: () => void } {
  let land!: () => void;
  const held = new Promise<void>((r) => { land = r; });
  const realFetch = global.fetch;
  vi.stubGlobal('fetch', vi.fn((url: string) => {
    if (url.endsWith('.json')) return held.then(() => ({ ok: true, json: () => Promise.resolve(FACE) }));
    if (url.endsWith('.png')) return Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) });
    return realFetch(url);
  }));
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 512, height: 512, close: () => {} })));
  return { land };
}

afterEach(() => vi.unstubAllGlobals());

const DATA: DiagramData = { nodes: [{ id: 'n', at: { x: 0, y: 0 }, rows: [{ kind: 'label', text: 'ABABABAB\nAB' }] }], edges: [] };
const OPTS = { layout: 'none' as const, font: { fontFamily: 'LazyRemeasure', fontSize: 32 }, measure: rendererMeasure };
const widthOf = (pose: unknown): number => (pose as RectPose).width;

describe('a body committed while its face is pending', () => {
  it('is sized for the face once the face loads', async () => {
    const { land } = heldFace();
    const landed = registerFont('LazyRemeasure', {}, '/lazy.json', '/lazy.png', { lazy: true });
    const specs = diagramScene(DATA, OPTS);
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: specs as never });
    const off = installFaceRemeasure(scene, { measure: rendererMeasure });
    const pending = widthOf(scene.get('n' as never)!.pose);

    land();
    await landed;
    await Promise.resolve();

    const fitted = widthOf(diagramScene(DATA, OPTS).find((s) => s.id === ('n' as never))!.pose);
    expect(fitted).toBeGreaterThan(pending);
    expect(widthOf(scene.get('n' as never)!.pose)).toBe(fitted);
    const row = scene.childrenOf('n' as never).map((id) => scene.get(id)!).find((c) => (c.data as { bodyRow?: number }).bodyRow === 0)!;
    expect(widthOf(row.pose)).toBe(fitted - 16);
    expect((row.pose as RectPose).height).toBe(2 * rendererMeasure('AB', OPTS.font).height);
    expect(scene.canUndo()).toBe(false);
    off();
  });
});

describe('a body locked while its face loads', () => {
  it('is sized for the face once it is unlocked', async () => {
    const { land } = heldFace();
    const font = { fontFamily: 'LazyRemeasureLocked', fontSize: 32 };
    const landed = registerFont('LazyRemeasureLocked', {}, '/lazy.json', '/lazy.png', { lazy: true });
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: diagramScene(DATA, { ...OPTS, font }) as never,
    });
    const off = installFaceRemeasure(scene, { measure: rendererMeasure });
    const pending = widthOf(scene.get('n' as never)!.pose);
    scene.setLocked('n' as never, true);

    land();
    await landed;
    await Promise.resolve();
    expect(widthOf(scene.get('n' as never)!.pose)).toBe(pending);

    scene.setLocked('n' as never, false);
    await Promise.resolve();
    expect(widthOf(scene.get('n' as never)!.pose)).toBeGreaterThan(pending);
    off();
  });
});

describe('a lock released by a subscriber the remeasure notifies', () => {
  it.each([
    ['body', 'n', 'n'], ['label', 'nm/label', 'nm/label'], ['connector label', 'nm/label', 'nm'],
  ])('still sizes the %s for the face', async (kind, id, locked) => {
    const { land } = heldFace();
    const font = { fontFamily: `LazyRemeasureFreed-${kind}`, fontSize: 32 };
    const landed = registerFont(font.fontFamily, {}, '/lazy.json', '/lazy.png', { lazy: true });
    const data: DiagramData = {
      nodes: [...DATA.nodes, { id: 'm', at: { x: 0, y: 400 }, rows: [{ kind: 'label', text: 'ABABABAB' }] }],
      edges: [{ id: 'nm', from: 'n', to: 'm', label: 'ABABABAB' }],
    };
    const measure = vi.fn(rendererMeasure);
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: diagramScene(data, { ...OPTS, font }) as never,
    });
    const off = installFaceRemeasure(scene, { measure });
    const pending = widthOf(scene.get(id as never)!.pose);
    scene.setLocked(locked as never, true);
    const open = widthOf(scene.get('m' as never)!.pose);
    const offUnlock = scene.subscribe(() => {
      if (widthOf(scene.get('m' as never)!.pose) !== open && scene.isLocked(locked as never)) scene.setLocked(locked as never, false);
    });

    land();
    await landed;
    for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(widthOf(scene.get(id as never)!.pose)).toBeGreaterThan(pending);
    const settled = measure.mock.calls.length;
    for (let i = 0; i < 4; i++) await Promise.resolve();
    expect(measure.mock.calls.length).toBe(settled);
    offUnlock();
    off();
  });
});

describe('remeasuring a scene with a locked node', () => {
  it('lays out the rest and leaves the locked body as it stands', () => {
    const two: DiagramData = { nodes: [{ id: 'a', at: { x: 0, y: 0 }, lines: ['aaaa'] }, { id: 'b', at: { x: 0, y: 100 }, lines: ['bbbb'] }], edges: [] };
    const narrow = (text: string) => ({ width: text.length * 4, height: 10 });
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
      initial: diagramScene(two, { layout: 'none', measure: narrow }) as never,
    });
    scene.setLocked('a' as never, true);
    const locked = scene.get('a' as never)!.pose;
    const open = widthOf(scene.get('b' as never)!.pose);
    remeasureText(scene, { measure: (text: string) => ({ width: text.length * 20, height: 30 }) });
    expect(scene.get('a' as never)!.pose).toEqual(locked);
    expect(widthOf(scene.get('b' as never)!.pose)).toBeGreaterThan(open);
  });
});

describe('remeasuring an off-page tag', () => {
  it('sizes it as one built with the new measure, unless it is locked', () => {
    const look = offPageTagLook(DIAGRAM_THEMES.paper!);
    const specs = [
      ...diagramScene({ nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }], edges: [{ id: 'ab', from: 'a', to: 'b' }] }),
      offPageTagSpec('ab', 'from', 'Page 2 · A', { ...look, layer: 'main' }), offPageTagSpec('ab', 'to', 'Page 1 · A', { ...look, layer: 'main' }),
    ];
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(), initial: specs as never });
    const [from, to] = ['ab/offpage-from', 'ab/offpage-to'];
    scene.setLocked(to as never, true);
    const locked = widthOf(scene.get(to as never)!.pose);
    const measure = (text: string) => ({ width: text.length * 20, height: 30 });
    remeasureText(scene, { measure });
    expect(widthOf(scene.get(from as never)!.pose)).toBe(offPageTagSize('Page 2 · A', { ...look, measure }).width);
    expect(widthOf(scene.get(to as never)!.pose)).toBe(locked);
  });
});
