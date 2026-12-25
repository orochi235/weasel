/**
 * What holds a resize on a `<SceneCanvas>`: `selectTool.resize`'s behaviors, or a source's they cover, then the
 * presets' `resizeBehaviors` in preset order, each as of the resize that asks.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act, render } from '@testing-library/react';
import { SceneCanvas, type Bounds, type BoundsConstraint, type FeaturePreset } from '@weasel-js/core';
import { asNodeId, createScene } from '@weasel-js/core/engine';
import { clampMinSize } from '../../actions/resize/behaviors/clampMinSize';
import { transformPreset } from '../../presets/composites';

type P = { x: number; y: number; width: number; height: number; rotation?: number };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

const A = asNodeId('a');

interface Given {
  presets?: readonly FeaturePreset[];
  own?: readonly BoundsConstraint<Bounds>[];
  /** Constraints an ambient entry publishes in a `resizePolicy` dep of its own. */
  published?: readonly BoundsConstraint<Bounds>[];
}

/** A canvas over one selected 50 by 50 box, and the box's size after its corner is dragged to 10, 10. */
function mount(first: Given) {
  const scene = createScene<object, 'main', P>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: A, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50, rotation: 0 }, data: {} });
  const canvasOf = ({ presets = [], own, published }: Given) => (
    <SceneCanvas<object, 'main', P> scene={scene} width={200} height={200} selection={{ initial: [A] }}
      features={[transformPreset, ...presets]}
      selectTool={own ? { resize: { behaviors: own } } : undefined}
      ambient={published ? [{
        id: 'policy', eligibility: { always: true },
        deps: { resizePolicy: () => ({ constraints: published, expandIds: (ids: string[]) => ids }) },
      }] : undefined} />
  );
  const { container, rerender } = render(canvasOf(first));
  const pointer = (type: string, at: number) => act(() => {
    container.querySelector('canvas')!
      .dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: at, clientY: at, pointerId: 1, button: 0 }));
  });
  return {
    give: (next: Given) => rerender(canvasOf(next)),
    resize: () => {
      pointer('pointerdown', 50);
      pointer('pointermove', 30);
      pointer('pointermove', 10);
      pointer('pointerup', 10);
      const { width, height } = scene.get(A)!.pose;
      act(() => { scene.undo(); });
      return [width, height];
    },
  };
}

const atLeast = (size: number) => clampMinSize({ minWidth: size, minHeight: size });
const heldTo = (id: string, size: number): FeaturePreset => ({ id, resizeBehaviors: [atLeast(size)] });

describe("a preset's resizeBehaviors", () => {
  it('hold a resize with no resize options on the canvas, and let go when the preset is turned off', () => {
    const { resize, give } = mount({});
    expect(resize()).toEqual([10, 10]);
    give({ presets: [heldTo('a', 30)] });
    expect(resize()).toEqual([30, 30]);
    give({});
    expect(resize()).toEqual([10, 10]);
  });

  it("run after the canvas's own, in preset order", () => {
    const ran: string[] = [];
    const saying = (name: string): BoundsConstraint<Bounds> => ({ onStart: () => { ran.push(name); } });
    const { resize } = mount({
      own: [saying('canvas')],
      presets: [{ id: 'a', resizeBehaviors: [saying('a')] }, { id: 'b', resizeBehaviors: [saying('b')] }],
    });
    resize();
    expect(ran).toEqual(['canvas', 'a', 'b']);
  });

  it("join a policy an ambient entry publishes, which the canvas's own options cover", () => {
    const { resize, give } = mount({ published: [atLeast(20)] });
    expect(resize()).toEqual([20, 20]);
    give({ published: [atLeast(20)], presets: [{ id: 'wide', resizeBehaviors: [clampMinSize({ minWidth: 40, minHeight: 0 })] }] });
    expect(resize()).toEqual([40, 20]);
    give({ published: [atLeast(20)], own: [atLeast(15)] });
    expect(resize()).toEqual([15, 15]);
  });
});

it('a changed selectTool.resize holds the very next resize', () => {
  const { resize, give } = mount({ own: [atLeast(20)] });
  expect(resize()).toEqual([20, 20]);
  give({ own: [atLeast(35)] });
  expect(resize()).toEqual([35, 35]);
});
