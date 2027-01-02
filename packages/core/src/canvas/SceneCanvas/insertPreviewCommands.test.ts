import { describe, expect, it, vi } from 'vitest';
import { boundsOfPath, type View } from '@weasel-js/geom';
import type { DrawCommand, GroupDrawCommand, ImageDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import { insertPreviewCommands } from './insertPreviewCommands';

const bitmap = {} as ImageBitmap;
vi.mock('@weasel-js/renderer', async (load) => ({
  ...(await load<typeof import('@weasel-js/renderer')>()),
  getImageBitmap: (src: string) => (src === 'loaded.png' ? bitmap : undefined),
}));

const style = { fill: '#000', stroke: '#000', lineWidth: 1, dash: [] };
const view = (sx: number, sy: number): View => ({ x: 0, y: 0, scale: { x: sx, y: sy } });

/** The screen extent of the preview's outline. */
function outline(geometry: Parameters<typeof insertPreviewCommands>[0]['geometry'], v: View) {
  const cmds = insertPreviewCommands({
    kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'polygon',
    bounds: { x: -10, y: -10, width: 20, height: 20 }, geometry, extras: {},
  }, v, style);
  const b = boundsOfPath((cmds[0] as PathDrawCommand).path);
  return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, w: b.width, h: b.height };
}

const square = { kind: 'polygon' as const, center: { x: 5, y: 5 }, radius: 10, sides: 4, rotation: Math.PI / 4 };
const star = { kind: 'star' as const, center: { x: 5, y: 5 }, outerRadius: 10, innerRadius: 5, points: 4, rotation: 0 };

describe('insertPreviewCommands radial shapes', () => {
  it.each([square, star])('keeps a $kind its size under a y-flipped view', (geom) => {
    const o = outline(geom, view(1, -1));
    expect(o.w).toBeCloseTo(outline(geom, view(1, 1)).w);
    expect(o.h).toBeCloseTo(outline(geom, view(1, 1)).h);
    expect(o.cx).toBeCloseTo(5);
    expect(o.cy).toBeCloseTo(-5);
  });

  it.each([square, star])('stretches a $kind with a stretched view, as the inserted node draws', (geom) => {
    const flat = outline(geom, view(1, 1));
    const o = outline(geom, view(2, 1));
    expect(o.w).toBeCloseTo(flat.w * 2);
    expect(o.h).toBeCloseTo(flat.h);
  });

  it('mirrors a rotated polygon under a flipped view', () => {
    const tri = { kind: 'polygon' as const, center: { x: 0, y: 0 }, radius: 10, sides: 3, rotation: 0.3 };
    const up = outline(tri, view(1, 1));
    const flipped = outline(tri, view(1, -1));
    expect(flipped.cy).toBeCloseTo(-up.cy);
  });
});

describe('insertPreviewCommands image', () => {
  it('draws the bare outline for an image preview with no extras', () => {
    const cmds = insertPreviewCommands({
      kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'image',
      bounds: { x: 0, y: 0, width: 20, height: 10 }, geometry: { kind: 'box' }, extras: undefined,
    } as Parameters<typeof insertPreviewCommands>[0], view(1, 1), style);
    expect(cmds.map((c) => c.kind)).toEqual(['path']);
  });
});

describe('insertPreviewCommands image under the view and copies', () => {
  const imagePreview = (v: View, copies?: [number, number, number, number, number, number][]) => insertPreviewCommands({
    kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'image',
    bounds: { x: 0, y: 0, width: 20, height: 10 }, geometry: { kind: 'box' }, extras: { src: 'loaded.png' },
    ...(copies ? { copyLevels: [copies] } : {}),
  }, v, style);
  const imageIn = (cmds: DrawCommand[]) => cmds.find((c): c is ImageDrawCommand => c.kind === 'image');

  it('mirrors the bitmap with a flipped view, as the outline beside it is', () => {
    expect(imageIn(imagePreview(view(1, 1)))).not.toHaveProperty('flipY');
    expect(imageIn(imagePreview(view(1, -1)))).toMatchObject({ flipY: true });
    expect(imageIn(imagePreview(view(-1, 1)))).toMatchObject({ flipX: true });
  });

  it('draws the bitmap in each copy, as it draws the outline', () => {
    const cmds = imagePreview(view(1, 1), [[-1, 0, 0, 1, 40, 0]]);
    const copy = cmds.find((c): c is GroupDrawCommand => c.kind === 'group');
    expect(copy?.children.map((c) => c.kind)).toEqual(['image', 'path']);
  });
});

describe('insertPreviewCommands copies far from the origin', () => {
  it('shares the commands of each inner level across its enclosing copies', () => {
    const copies = Array.from({ length: 99 }, (_, i) => [1, 0, 0, 1, i + 1, 0] as const);
    const cmds = insertPreviewCommands({
      kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'rect',
      bounds: { x: 0, y: 0, width: 2, height: 2 }, geometry: { kind: 'box' }, extras: {},
      copyLevels: Array.from({ length: 5 }, () => copies),
    }, view(1, 1), style);
    let level = cmds;
    for (let depth = 0; depth < 5; depth++) {
      expect(level).toHaveLength(100);
      const firstCopy = level.at(1) as GroupDrawCommand;
      const lastCopy = level.at(-1) as GroupDrawCommand;
      expect(lastCopy.children).toBe(firstCopy.children);
      level = firstCopy.children;
    }
    expect(level.map((cmd) => cmd.kind)).toEqual(['path']);
  });

  it('keeps an unmoved copy exactly on the original', () => {
    const v: View = { x: 1e9, y: 1e9, scale: { x: 1e5, y: 1e5 } };
    const cmds = insertPreviewCommands({
      kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'rect',
      bounds: { x: 1e9 + 0.15, y: 1e9 + 0.15, width: 0.2, height: 0.2 }, geometry: { kind: 'box' }, extras: {},
      copyLevels: [[[1, 0, 0, 1, 0, 0]]],
    }, v, style);
    const copy = cmds.find((c): c is GroupDrawCommand => c.kind === 'group');
    expect(Array.from(copy?.transform ?? [])).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('carries a mirror copy into screen space', () => {
    // Mirrored about world x = 10 under a 2× view at x = 4: screen x = 2·(x − 4), so about screen x = 12.
    const cmds = insertPreviewCommands({
      kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'rect',
      bounds: { x: 0, y: 0, width: 2, height: 2 }, geometry: { kind: 'box' }, extras: {},
      copyLevels: [[[-1, 0, 0, 1, 20, 0]]],
    }, { x: 4, y: 0, scale: { x: 2, y: 3 } }, style);
    const copy = cmds.find((c): c is GroupDrawCommand => c.kind === 'group');
    expect(Array.from(copy?.transform ?? [])).toEqual([-1, 0, 0, 0, 1, 0, 24, 0, 1]);
  });
});

describe('insertPreviewCommands far from the origin', () => {
  it('keeps an outline its fraction of a pixel where world and view corner are both large', () => {
    const far = 1e8;
    const cmds = insertPreviewCommands({
      kind: 'insertPreview', visibilityId: 'action.insert-preview', shape: 'rect',
      bounds: { x: far + 2 ** -24, y: 0, width: 2 ** -23, height: 2 ** -23 }, geometry: { kind: 'box' }, extras: {},
    } as Parameters<typeof insertPreviewCommands>[0], { x: far, y: 0, scale: { x: 1e8, y: 1e8 } }, style);
    const b = boundsOfPath((cmds[0] as PathDrawCommand).path);
    expect(b.x).toBeCloseTo(2 ** -24 * 1e8, 4);
  });
});
