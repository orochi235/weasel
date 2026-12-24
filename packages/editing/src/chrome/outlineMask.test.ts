import { describe, expect, it } from 'vitest';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { pathContainsPoint, pathFromD, type Path } from '@weasel-js/geom';
import { createScene, asNodeId, type RectPose } from '@weasel-js/core/engine';
import type { DrawnBoundsScene } from '@weasel-js/core';
import { createSelectionOverlayLayer } from './overlay';
import { clipOutside, occludersOf, type MaskReads } from './outlineMask';

const FILL = { fill: { paint: { kind: 'solid', color: '#f00' } } } as const;
const DIMS = { width: 400, height: 400, dpr: 1 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function sceneOf() {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const mark = (id: string, pose: RectPose, extra: object = {}) => scene.add({
    id: asNodeId(id), kind: 'mark', layer: 'main', data: { shape: 'rect', ...FILL }, pose, ...extra,
  } as never);
  mark('below', { x: 80, y: 0, width: 60, height: 60 });
  mark('a', { x: 0, y: 0, width: 100, height: 60 });
  mark('label', { x: 90, y: 10, width: 40, height: 20 }, { parent: asNodeId('a'), pickable: false });
  mark('front', { x: 80, y: 20, width: 60, height: 60 });
  mark('far', { x: 300, y: 300, width: 20, height: 20 });
  mark('ghost', { x: -20, y: -20, width: 40, height: 40 }, { hidden: true });
  return scene;
}

function layerFor(scene: ReturnType<typeof sceneOf>, ids: string[], mask: boolean | { hidden?: number } = true) {
  return createSelectionOverlayLayer<RectPose>({
    getSelection: () => ids.map(asNodeId),
    getPose: (id) => scene.get(asNodeId(id))!.pose,
    scene,
    handles: false,
    outline: { width: 2, follow: 'shape', mask },
  });
}

const groups = (cmds: readonly DrawCommand[]) => cmds.filter((c): c is GroupDrawCommand => c.kind === 'group');
/** Every group in `cmds`, those inside others included. */
const allGroups = (cmds: readonly DrawCommand[]): GroupDrawCommand[] =>
  groups(cmds).flatMap((g) => [g, ...allGroups(g.children)]);
const clipOf = (cmds: readonly DrawCommand[]): Path | undefined => allGroups(cmds).find((g) => g.clip)?.clip;

function readsOf(scene: ReturnType<typeof sceneOf>): MaskReads {
  return {
    scene: scene as unknown as MaskReads['scene'],
    poseOf: (id) => scene.get(asNodeId(id))?.pose,
    inFlight: () => false,
  };
}

describe('outline mask occluders', () => {
  it('takes the nodes painted after the outlined one, less its own subtree and hidden nodes', () => {
    const scene = sceneOf();
    const area = { x: -50, y: -50, width: 500, height: 500 };
    expect(occludersOf('a', area, readsOf(scene), VIEW.scale, new Map()).ids).toEqual(['front', 'far']);
  });

  it('keeps only those whose ink meets the area', () => {
    const scene = sceneOf();
    const area = { x: -3, y: -3, width: 106, height: 66 };
    expect(occludersOf('a', area, readsOf(scene), VIEW.scale, new Map()).ids).toEqual(['front']);
  });

  it('skips layers the view does not paint', () => {
    const scene = sceneOf();
    const area = { x: -3, y: -3, width: 106, height: 66 };
    const reads = { ...readsOf(scene), paints: () => false };
    expect(occludersOf('a', area, reads, VIEW.scale, new Map()).ids).toEqual([]);
  });

  it('takes an unfilled shape in front as covering only its stroke', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({
      id: asNodeId('inner'), kind: 'mark', layer: 'main', data: { shape: 'rect', ...FILL }, pose: { x: 40, y: 40, width: 20, height: 20 },
    } as never);
    scene.add({
      id: asNodeId('frame'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 },
      data: { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#000' }, width: 2 } },
    } as never);
    const reads = readsOf(scene as unknown as ReturnType<typeof sceneOf>);
    const area = { x: -5, y: 37, width: 70, height: 26 };
    const clip = clipOutside(occludersOf('inner', area, reads, VIEW.scale, new Map()).regions, area, 1)!;
    expect(pathContainsPoint(clip, 50, 50)).toBe(true);
    expect(pathContainsPoint(clip, 0, 50)).toBe(false);
  });

  describe('covers with the ink a shape in front paints', () => {
    const BLACK = { paint: { kind: 'solid', color: '#000' } } as const;
    /** Whether the clip leaves `at` uncovered under a 100 by 100 node painted with `data`. */
    function openAt(data: object, at: [number, number]): boolean {
      const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
      const box = { x: 0, y: 0, width: 100, height: 100 };
      scene.add({ id: asNodeId('under'), kind: 'mark', layer: 'main', data: { shape: 'rect', ...FILL }, pose: box } as never);
      scene.add({ id: asNodeId('over'), kind: 'mark', layer: 'main', data, pose: box } as never);
      const area = { x: -20, y: -20, width: 140, height: 140 };
      const found = occludersOf('under', area, readsOf(scene as unknown as ReturnType<typeof sceneOf>), VIEW.scale, new Map());
      const clip = clipOutside(found.regions, area, 1);
      return clip === null || pathContainsPoint(clip, ...at);
    }

    it('an inner stroke, by its band', () => {
      const inner = { shape: 'rect', stroke: { ...BLACK, width: 10, align: 'inner' } };
      expect(openAt(inner, [50, 5])).toBe(false);
      expect(openAt(inner, [50, 50])).toBe(true);
    });

    it('a fill over an open path, by what the fill closes', () => {
      const path = pathFromD('M 0 0 L 100 0 L 100 100');
      expect(openAt({ path, ...FILL }, [70, 30])).toBe(false);
      expect(openAt({ path, ...FILL }, [30, 70])).toBe(true);
    });

    it('a dashed or trimmed stroke, by the dashes it draws, beside any fill', () => {
      const dashed = { shape: 'rect', stroke: { ...BLACK, width: 10, dash: [20, 20] } };
      expect([openAt(dashed, [10, -3]), openAt(dashed, [30, -3])]).toEqual([false, true]);
      expect([openAt({ ...dashed, ...FILL }, [30, -3]), openAt({ ...dashed, ...FILL }, [30, 3])]).toEqual([true, false]);
      const trimmed = { shape: 'rect', stroke: { ...BLACK, width: 10, trim: { end: 0.25 } } };
      expect([openAt(trimmed, [50, 0]), openAt(trimmed, [50, 100])]).toEqual([false, true]);
    });

    it('nothing at all, by nothing', () => {
      expect(openAt({}, [50, 50])).toBe(true);
      expect(openAt({ shape: 'rect' }, [50, 50])).toBe(true);
    });
  });

  it('nothing in front: the topmost node gets no occluders', () => {
    const scene = sceneOf();
    const area = { x: 0, y: 0, width: 1000, height: 1000 };
    expect(occludersOf('ghost', area, readsOf(scene), VIEW.scale, new Map()).ids).toEqual([]);
  });
});

describe('outline.mask under anisotropic zoom', () => {
  /** A filled box with another painted after it, 5 world units past one side, and the clip its outline draws in. */
  function clipBeside(scale: { x: number; y: number }, front: RectPose, outline: object = {}) {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const mark = (id: string, pose: RectPose) => scene.add({
      id: asNodeId(id), kind: 'mark', layer: 'main', data: { shape: 'rect', ...FILL }, pose,
    } as never);
    mark('a', { x: 0, y: 0, width: 40, height: 40 });
    mark('front', front);
    const layer = createSelectionOverlayLayer<RectPose>({
      getSelection: () => [asNodeId('a')], scene, handles: false, outline: { width: 6, follow: 'shape', mask: true, ...outline },
    });
    return clipOf(layer.draw(undefined, { x: 0, y: 0, scale }, DIMS));
  }
  const RIGHT = { x: 45, y: 0, width: 20, height: 40 };
  const BELOW = { x: 0, y: 45, width: 40, height: 20 };

  it('takes what the outline reaches along the axis zoomed least, and not what it does not along the other', () => {
    const wide = clipBeside({ x: 1, y: 3 }, RIGHT)!;
    expect(pathContainsPoint(wide, 45.5, 20)).toBe(false);
    const tall = clipBeside({ x: 3, y: 1 }, BELOW)!;
    expect(pathContainsPoint(tall, 20, 45.5)).toBe(false);
    expect(clipBeside({ x: 1, y: 3 }, BELOW)).toBeUndefined();
    expect(clipBeside({ x: 3, y: 1 }, RIGHT)).toBeUndefined();
  });

  it("takes what a mitered corner reaches past the outline's width", () => {
    const corner = { x: 48, y: 48, width: 20, height: 20 };
    expect(clipBeside({ x: 1, y: 1 }, corner)).toBeUndefined();
    expect(clipBeside({ x: 1, y: 1 }, corner, { join: 'miter' })).toBeDefined();
  });
});

describe('outline.mask in a view that reorders its layers', () => {
  function drawIn(selected: string, ranks: Record<string, number> | undefined) {
    const scene = createScene<unknown, 'low' | 'high', RectPose>({ systemLayers: [{ id: 'low' }, { id: 'high' }] });
    const mark = (id: string, layer: string, x: number) => scene.add({
      id: asNodeId(id), kind: 'mark', layer, data: { shape: 'rect', ...FILL }, pose: { x, y: 0, width: 60, height: 60 },
    } as never);
    mark('l', 'low', 0);
    mark('h', 'high', 40);
    let now = ranks;
    const layer = createSelectionOverlayLayer<RectPose>({
      getSelection: () => [asNodeId(selected)], scene, handles: false, outline: { width: 2, follow: 'shape', mask: true },
    });
    const draw = () => clipOf(layer.draw({ getChromeState: () => (now ? { layerRank: (id: string) => now![id] } : {}) }, VIEW, DIMS));
    return { draw, reorder: (next: Record<string, number>) => { now = next; } };
  }

  it('covers an outline with what the view paints over it', () => {
    expect(drawIn('l', undefined).draw()).toBeDefined();
    expect(drawIn('h', undefined).draw()).toBeUndefined();
    const swapped = { low: 1, high: 0 };
    expect(drawIn('l', swapped).draw()).toBeUndefined();
    expect(pathContainsPoint(drawIn('h', swapped).draw()!, 41, 30)).toBe(false);
    // Painted as one, in the scene's order.
    expect(drawIn('l', { low: 0, high: 0 }).draw()).toBeDefined();
  });

  it('follows a change of order alone', () => {
    const view = drawIn('l', { low: 0, high: 1 });
    expect(view.draw()).toBeDefined();
    view.reorder({ low: 1, high: 0 });
    expect(view.draw()).toBeUndefined();
  });
});

describe('outline.mask on the selection layer', () => {
  it('clips the outline to outside what paints in front of it', () => {
    const scene = sceneOf();
    const clip = clipOf(layerFor(scene, ['a']).draw(undefined, VIEW, DIMS))!;
    expect(clip.kind).toBe('polygon');
    expect(clip.kind === 'polygon' && clip.fillRule).toBe('evenodd');
    // Inside `front`, which paints after `a`.
    expect(pathContainsPoint(clip, 101, 50)).toBe(false);
    // On `a`'s outline, clear of `front`; and inside `below`, which paints before it.
    expect(pathContainsPoint(clip, 50, -1)).toBe(true);
    expect(pathContainsPoint(clip, 101, 10)).toBe(true);
  });

  it('draws the covered part faintly with mask.hidden, clipped to what covers it', () => {
    const scene = sceneOf();
    const faint = allGroups(layerFor(scene, ['a'], { hidden: 0.35 }).draw(undefined, VIEW, DIMS)).find((g) => g.alpha !== undefined)!;
    expect(faint.alpha).toBe(0.35);
    const inside = groups(faint.children).find((g) => g.clip)!.clip!;
    expect(pathContainsPoint(inside, 101, 50)).toBe(true);
    expect(pathContainsPoint(inside, 50, -1)).toBe(false);
    expect(allGroups(layerFor(scene, ['a']).draw(undefined, VIEW, DIMS)).some((g) => g.alpha !== undefined)).toBe(false);
  });

  it('cuts the ink of every selected node from the whole outline, covered or not', () => {
    const [outline, ...rest] = groups(layerFor(sceneOf(), ['below', 'a'], { hidden: 0.35 }).draw(undefined, VIEW, DIMS));
    expect(rest).toEqual([]);
    const cuts = allGroups([outline!]).filter((g) => g.composite === 'destination-out');
    expect(cuts).toHaveLength(1);
    expect(cuts[0]!.children).toHaveLength(2);
    // Last, unclipped, and over every grown part, faint ones too.
    expect(outline!.children.at(-1)).toBe(cuts[0]);
    expect(cuts[0]!.clip).toBeUndefined();
    expect(outline!.clip).toBeUndefined();
    expect(outline!.isolate).toBe(true);
  });

  it('draws an uncovered outline with no clip', () => {
    const scene = sceneOf();
    const cmds = layerFor(scene, ['front']).draw(undefined, VIEW, DIMS);
    expect(groups(cmds)).toHaveLength(1);
    expect(clipOf(cmds)).toBeUndefined();
  });

  it('draws no clip with mask off', () => {
    const scene = sceneOf();
    expect(clipOf(layerFor(scene, ['a'], false).draw(undefined, VIEW, DIMS))).toBeUndefined();
  });

  it('keeps the clip until the scene changes', () => {
    const scene = sceneOf();
    const layer = layerFor(scene, ['a']);
    const first = clipOf(layer.draw(undefined, VIEW, DIMS));
    expect(clipOf(layer.draw(undefined, { x: 5, y: 0, scale: { x: 1, y: 1 } }, DIMS))).toBe(first);
    scene.setPose(asNodeId('front'), { x: 200, y: 200, width: 60, height: 60 });
    expect(clipOf(layer.draw(undefined, VIEW, DIMS))).toBeUndefined();
    scene.setPose(asNodeId('front'), { x: 80, y: 20, width: 60, height: 60 });
    const back = clipOf(layer.draw(undefined, VIEW, DIMS));
    expect(back).toBeDefined();
    expect(back).not.toBe(first);
  });

  describe('follows a node in front that the scene has not moved', () => {
    const AWAY = { x: 200, y: 200, width: 60, height: 60 };
    const over = (x: number) => ({ x, y: 20, width: 60, height: 60 });

    it('through a gesture preview, across the outline, out of it, and back when it is canceled', () => {
      const scene = sceneOf();
      let preview: RectPose | null = AWAY;
      const layer = createSelectionOverlayLayer<RectPose>({
        getSelection: () => [asNodeId('a')], scene, handles: false, outline: { width: 2, follow: 'shape', mask: true },
      });
      const previewPose = (id: string) => (id === 'far' ? preview : null);
      const draw = () => clipOf(layer.draw({
        getEffectivePose: (id: string) => previewPose(id) ?? scene.get(asNodeId(id))!.pose,
        getPreviewSources: () => (preview ? [{ previewPose }] : []),
      }, VIEW, DIMS))!;
      const open = (clip: Path) => [20, 50].map((x) => pathContainsPoint(clip, x, 61));
      expect(open(draw())).toEqual([true, true]);
      // A fresh object each frame, as a gesture answers.
      preview = { x: 10, y: 50, width: 20, height: 20 };
      const first = draw();
      expect(open(first)).toEqual([false, true]);
      preview = { ...preview };
      expect(draw()).toBe(first);
      preview = { ...preview, x: 40 };
      expect(open(draw())).toEqual([true, false]);
      preview = null;
      expect(open(draw())).toEqual([true, true]);
    });

    it('through getPose alone', () => {
      const scene = sceneOf();
      let at: RectPose = over(80);
      const layer = createSelectionOverlayLayer<RectPose>({
        getSelection: () => [asNodeId('a')], getPose: (id) => (id === 'front' ? at : scene.get(asNodeId(id))!.pose),
        scene, handles: false, outline: { width: 2, follow: 'shape', mask: true },
      });
      expect(clipOf(layer.draw(undefined, VIEW, DIMS))).toBeDefined();
      at = AWAY;
      expect(clipOf(layer.draw(undefined, VIEW, DIMS))).toBeUndefined();
      at = over(80);
      expect(clipOf(layer.draw(undefined, VIEW, DIMS))).toBeDefined();
    });
  });

  it('refuses mask without a shape to follow, or a scene with no paint order', () => {
    const scene = sceneOf();
    const base = { getSelection: () => [asNodeId('a')], handles: false as const };
    expect(() => createSelectionOverlayLayer({ ...base, scene, outline: { mask: true } }))
      .toThrow(/follow: 'shape'/);
    const bare: DrawnBoundsScene = { get: (id) => scene.get(id) as never };
    expect(() => createSelectionOverlayLayer({ ...base, shapes: bare, outline: { follow: 'shape', mask: true } }))
      .toThrow(/renderOrderNodes/);
  });
});
