import { render, act, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { asNodeId, worldPoseOf, type RectPose, type Scene } from '@weasel-js/core';
import { LayoutDemo } from '../LayoutDemo';

const held = vi.hoisted(() => ({ scene: null as Scene<unknown, string, RectPose> | null }));
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    loadScene: (...args: never[]) => {
      const scene = (core.loadScene as (...a: never[]) => Scene<unknown, string, RectPose>)(...args);
      held.scene = scene;
      return scene;
    },
  };
});

// The canvas backend is GL-only; jsdom can't paint it and won't even hand back
// a usable context without a stub. Stub `getContext` (and pointer-capture) so
// SceneCanvas mounts, hit-tests, and routes the gesture exactly as it does in
// the browser; the committed poses are read from the scene it loads.
beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => ({
    canvas: { width: 0, height: 0 },
    clearRect: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(),
    save: vi.fn(), restore: vi.fn(), translate: vi.fn(), setTransform: vi.fn(),
    scale: vi.fn(), setLineDash: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(),
    moveTo: vi.fn(), lineTo: vi.fn(), arc: vi.fn(), stroke: vi.fn(), fill: vi.fn(),
    fillText: vi.fn(), measureText: vi.fn(() => ({ width: 10 })),
    font: '', textBaseline: '', globalAlpha: 1,
    fillStyle: '', strokeStyle: '', lineWidth: 1,
  } as unknown as CanvasRenderingContext2D));
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

/** Where a tile stands in the document, in world space, and its container. */
function placed(id: string) {
  const scene = held.scene!;
  const { x, y } = worldPoseOf(scene, asNodeId(id), 'document')!;
  return { x, y, parent: scene.get(asNodeId(id))!.parent };
}

describe('LayoutDemo', () => {
  it('drags a child from the freeform container into the tileGrid and reflows', () => {
    const { container } = render(<LayoutDemo />);
    const canvas = container.querySelector('canvas')!;
    // jsdom rects are all-zero; the dispatcher's client→world mapping needs a
    // real canvas box. Default view is identity, so client coords == world.
    canvas.getBoundingClientRect = () => ({
      left: 0, top: 0, x: 0, y: 0, width: 620, height: 260,
      right: 620, bottom: 260, toJSON: () => ({}),
    }) as DOMRect;

    // BEFORE: f1 lives in F at (50,80); g1 lives in G's top-left cell.
    expect(placed('f1')).toEqual({ x: 50, y: 80, parent: 'F' });
    expect(placed('g1')).toEqual({ x: 210, y: 40, parent: 'G' });

    // Select f1 first. moveAction binds to `selected-body`, so the drag only
    // routes to move once f1 is in the selection. A sub-threshold press/release
    // on f1's center (65,95) synthesizes the selecting click.
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 65, clientY: 95, pointerId: 1 }));
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 65, clientY: 95, pointerId: 1 }));
    });

    // Drag f1 from its center (65,95) into G's top-right cell — g1 holds the
    // top-left one. G is at (210,40,180,180); a 2×2 grid → 90×90 cells; the
    // top-right cell centers on (345,85). The first pointermove crosses the 4px drag threshold (forwards
    // the buffered pointerdown → move.start); the threshold-crossing move
    // carries the world delta the layout pass + commit act on. Dropping f1's
    // center inside G's top-right cell makes the tileGrid strategy snap f1 to
    // the cell origin (300,40) and the commit reparents f1 under G.
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 65, clientY: 95, pointerId: 1 }));
    });
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 75, clientY: 95, pointerId: 1 }));
    });
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 345, clientY: 85, pointerId: 1 }));
    });
    act(() => {
      canvas.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: 345, clientY: 85, pointerId: 1 }));
    });

    // Reparented into G by the commit, and at the tileGrid cell's origin: proof the
    // destination strategy reflowed the dragged child. A non-layout translate would
    // have left it at (330,70).
    expect(placed('f1')).toEqual({ x: 300, y: 40, parent: 'G' });
  });

  it('places an added tile in the free grid cell nearest where it starts', () => {
    const { getByText } = render(<LayoutDemo />);
    act(() => { fireEvent.click(getByText('add tile')); });
    const tile = held.scene!.childrenOf(asNodeId('G')).find((id) => id !== 'g1')!;
    // It starts in G's bottom-right corner, so it lands in the bottom-right
    // cell: G's origin (210,40) plus one 90px cell each way.
    expect(placed(tile)).toEqual({ x: 300, y: 130, parent: 'G' });
  });
});
