import { beforeAll, describe, expect, it } from 'vitest';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ActionsProvider, ActionsScope, useActionsRegistry } from '@weasel-js/routing/react';
import { createDispatcher, type Action, type Dispatcher } from '@weasel-js/routing';
import type { Paint, GradientPaint, PaintUnits, Stroke, Fill } from '@weasel-js/paint';
import type { View } from '@weasel-js/geom';
import { seedMeshPatch, type MeshGradientPaint } from '@weasel-js/renderer/mesh';
import {
  createScene,
  asNodeId,
  type RectPose,
} from '@weasel-js/core';
import { SceneGradientHandles } from './SceneGradientHandles';
import '@weasel-js/paint-kinds/mesh';

const STOPS = [
  { offset: 0, color: '#000000' },
  { offset: 1, color: '#ffffff' },
];

/** A left-to-right ramp across the node's box, in the frame the node stores. */
const BOUNDS_RAMP: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 1, y: 0 },
  stops: STOPS,
  units: 'bounds',
};

beforeAll(() => {
  class StubRO {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  (globalThis as unknown as { ResizeObserver: typeof StubRO }).ResizeObserver = StubRO;
  // jsdom implements neither pointer capture nor SVG layout. One rect for
  // every element makes overlay pixels and client coordinates the same space.
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 400, bottom: 300, width: 400, height: 300, toJSON: () => {} } as DOMRect;
  };
});

interface Data { fill?: Fill | null; stroke?: Stroke | null }
type Layer = 'main';

function sceneWith(pose: RectPose, data: Data): ReturnType<typeof createScene<Data, Layer>> {
  const scene = createScene<Data, Layer>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'main', pose, data });
  return scene;
}

/** Records the params every ongoing invocation of `id` sees, and into `ends` how each one ended. */
function recorder(id: string, seen: Record<string, unknown>[], ends?: string[]): Action {
  return {
    id,
    label: id,
    invoker: {
      timing: 'ongoing',
      start: (ctx) => {
        seen.push({ action: id, phase: 'start', ...ctx.params });
        return {
          onMove: (move) => { seen.push({ action: id, phase: 'move', ...move.params }); },
          onEnd: (_ctx, reason) => { ends?.push(reason); },
        };
      },
    },
  };
}

/** Registers stub `setFill` / `setStroke` actions and only then mounts the
 *  overlay — `begin` resolves against the registry at call time. */
function Harness(props: { seen: Record<string, unknown>[]; ends?: string[]; dispatcherRef?: { current: Dispatcher | null }; children: ReactNode }): ReactElement | null {
  const registry = useActionsRegistry();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!registry) return;
    registry.register(recorder('setFill', props.seen, props.ends));
    registry.register(recorder('setStroke', props.seen, props.ends));
    const dispatcher = createDispatcher({ getAction: (id: string) => registry.list().find((a) => a.id === id) });
    registry.setDispatcher(dispatcher);
    if (props.dispatcherRef) props.dispatcherRef.current = dispatcher;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- renders children once the registrations this effect makes are in
    setReady(true);
  }, [registry, props.seen, props.ends, props.dispatcherRef]);
  return ready ? <>{props.children}</> : null;
}

function Overlay(props: {
  scene: ReturnType<typeof createScene<Data, Layer>>;
  slot: 'fill' | 'stroke';
  seen: Record<string, unknown>[];
  ends?: string[];
  dispatcherRef?: { current: Dispatcher | null };
  nodeId?: string;
  view?: View | (() => View);
}): ReactElement {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <ActionsProvider>
      <div ref={ref}>
        <Harness seen={props.seen} ends={props.ends} dispatcherRef={props.dispatcherRef}>
          <SceneGradientHandles scene={props.scene} containerRef={ref} nodeId={props.nodeId ?? 'a'} slot={props.slot} view={props.view} />
        </Harness>
      </div>
    </ActionsProvider>
  );
}

function drag(label: string, to: { x: number; y: number }): void {
  const handle = screen.getByLabelText(label);
  const at = { clientX: Number(handle.getAttribute('cx')), clientY: Number(handle.getAttribute('cy')) };
  fireEvent.pointerDown(handle, { ...at, pointerId: 1 });
  fireEvent.pointerMove(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
  fireEvent.pointerUp(handle, { clientX: to.x, clientY: to.y, pointerId: 1 });
}

const BOX: RectPose = { x: 0, y: 0, width: 200, height: 100 };

function expectAt(label: string, x: number, y: number): void {
  const el = screen.getByLabelText(label);
  expect(Number(el.getAttribute('cx'))).toBeCloseTo(x, 6);
  expect(Number(el.getAttribute('cy'))).toBeCloseTo(y, 6);
}

describe('SceneGradientHandles', () => {
  it('draws nothing when the targeted slot holds no gradient', () => {
    const scene = sceneWith(BOX, { fill: { paint: { kind: 'solid', color: '#ff0000' } } });
    render(<Overlay scene={scene} slot="fill" seen={[]} />);
    expect(screen.queryByLabelText('Gradient start')).toBeNull();
  });

  it('reads the slot it is given, not whichever paint the node has', () => {
    const scene = sceneWith(BOX, {
      fill: { paint: { kind: 'solid', color: '#ff0000' } },
      stroke: { paint: BOUNDS_RAMP, width: 2 },
    });
    const { rerender } = render(<Overlay scene={scene} slot="fill" seen={[]} />);
    expect(screen.queryByLabelText('Gradient start')).toBeNull();
    rerender(<Overlay scene={scene} slot="stroke" seen={[]} />);
    expect(screen.getByLabelText('Gradient start')).toBeInTheDocument();
  });

  it('resolves the stored bounds-frame gradient onto the node box', () => {
    const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    render(<Overlay scene={scene} slot="fill" seen={[]} />);
    expect(screen.getByLabelText('Gradient start')).toHaveAttribute('cx', '0');
    expect(screen.getByLabelText('Gradient end')).toHaveAttribute('cx', '200');
  });

  // The regression: the handles must sit on the paint the renderer draws, and
  // the renderer rotates the node.
  it('places the handles on a rotated node where the paint actually is', () => {
    const scene = sceneWith({ x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 },
      { fill: { paint: BOUNDS_RAMP } });
    render(<Overlay scene={scene} slot="fill" seen={[]} />);
    // Unrotated the ramp would run (0,0)→(100,0); the quarter turn swings it
    // down the box's right edge.
    expectAt('Gradient start', 100, 0);
    expectAt('Gradient end', 100, 100);
  });

  it('commits a dragged handle back through setFill in the bounds frame', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    render(<Overlay scene={scene} slot="fill" seen={seen} />);
    drag('Gradient end', { x: 100, y: 0 });

    expect(seen.at(-1)).toMatchObject({
      action: 'setFill',
      paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 0.5, y: 0 }, units: 'bounds' },
      ids: ['a'],
    });
  });

  it.each(['node lock', 'layer lock', 'hidden layer', 'hidden ancestor'] as const)(
    'cancels a held edit when gated by %s',
    (gate) => {
      const ends: string[] = [];
      const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
      const parent = asNodeId('parent');
      scene.add({ id: parent, kind: 'mark', layer: 'main', pose: BOX, data: {} });
      scene.move(asNodeId('a'), parent);
      render(<Overlay scene={scene} slot="fill" seen={[]} ends={ends} />);
      const handle = screen.getByLabelText('Gradient end');
      fireEvent.pointerDown(handle, { clientX: 200, clientY: 0, pointerId: 1 });
      fireEvent.pointerMove(handle, { clientX: 100, clientY: 50, pointerId: 1 });
      act(() => {
        if (gate === 'node lock') scene.setLocked(asNodeId('a'), true);
        if (gate === 'layer lock') scene.setLayerLocked('main', true);
        if (gate === 'hidden layer') scene.setLayerVisible('main', false);
        if (gate === 'hidden ancestor') scene.setHidden(parent, true);
      });
      expect(ends).toEqual(['cancel']);
      if (gate.startsWith('hidden')) expect(screen.queryByLabelText('Gradient end')).toBeNull();
      else expect(handle).toHaveAttribute('aria-disabled', 'true');
    },
  );

  it('cancels the action when a handle drag is canceled, and leaves nothing open to commit later', () => {
    const ends: string[] = [];
    const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    const { unmount } = render(<Overlay scene={scene} slot="fill" seen={[]} ends={ends} />);
    const handle = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(handle, { clientX: 200, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 100, clientY: 50, pointerId: 1 });
    fireEvent.pointerCancel(handle, { clientX: 100, clientY: 50, pointerId: 1 });
    expect(ends).toEqual(['cancel']);
    unmount();
    expect(ends).toEqual(['cancel']);
  });

  it('restores the stored paint and suppresses the rest of a drag after dispatcher cancellation', () => {
    const dispatcherRef: { current: Dispatcher | null } = { current: null };
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    render(<Overlay scene={scene} slot="fill" seen={seen} dispatcherRef={dispatcherRef} />);
    const handle = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(handle, { clientX: 200, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 100, clientY: 50, pointerId: 1 });
    expect(handle).toHaveAttribute('cx', '100');
    act(() => dispatcherRef.current!.cancelAll('cancel'));
    expect(handle).toHaveAttribute('cx', '200');
    const calls = seen.length;
    fireEvent.pointerMove(handle, { clientX: 80, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(handle, { clientX: 80, clientY: 50, pointerId: 1 });
    expect(seen).toHaveLength(calls);
  });

  it('cancels a drag still held when the overlay unmounts, once, and writes nothing after', () => {
    const ends: string[] = [];
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    const { unmount } = render(<Overlay scene={scene} slot="fill" seen={seen} ends={ends} />);
    const handle = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(handle, { clientX: 200, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(handle, { clientX: 100, clientY: 50, pointerId: 1 });
    const written = seen.length;
    unmount();
    expect(ends).toEqual(['cancel']);
    expect(seen).toHaveLength(written);
  });

  it('cancels an open drag when the target changes to another node of the same kind', () => {
    const ends: string[] = [];
    const seen: Record<string, unknown>[] = [];
    const data = { fill: { paint: BOUNDS_RAMP } };
    const scene = sceneWith(BOX, data);
    scene.add({ id: asNodeId('b'), kind: 'mark', layer: 'main', pose: BOX, data });
    const at = (nodeId: string) => <Overlay scene={scene} slot="fill" seen={seen} ends={ends} nodeId={nodeId} />;
    const { rerender } = render(at('a'));
    const oldEnd = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(oldEnd, { clientX: 200, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(oldEnd, { clientX: 100, clientY: 50, pointerId: 1 });

    rerender(at('b'));
    const newEnd = screen.getByLabelText('Gradient end');
    fireEvent.pointerMove(newEnd, { clientX: 80, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(newEnd, { clientX: 80, clientY: 50, pointerId: 1 });
    expect(ends).toEqual(['cancel']);
    expect(seen.map(({ ids }) => ids)).toEqual([['a']]);
    expectAt('Gradient end', 200, 0);
  });

  it('cancels an open drag when the scene and actions registry are replaced under the same node id', () => {
    const ends: string[] = [];
    const seen: Record<string, unknown>[] = [];
    const first = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    const second = sceneWith(BOX, { fill: { paint: BOUNDS_RAMP } });
    function Swap(props: { scene: typeof first; isolate: boolean }): ReactElement {
      const ref = useRef<HTMLDivElement>(null);
      return (
        <ActionsProvider>
          <div ref={ref}>
            <ActionsScope isolate={props.isolate}>
              <Harness seen={seen} ends={ends}>
                <SceneGradientHandles scene={props.scene} containerRef={ref} nodeId="a" slot="fill" />
              </Harness>
            </ActionsScope>
          </div>
        </ActionsProvider>
      );
    }
    const { rerender } = render(<Swap scene={first} isolate={false} />);
    const oldEnd = screen.getByLabelText('Gradient end');
    fireEvent.pointerDown(oldEnd, { clientX: 200, clientY: 0, pointerId: 1 });
    fireEvent.pointerMove(oldEnd, { clientX: 100, clientY: 50, pointerId: 1 });
    const written = seen.length;

    rerender(<Swap scene={second} isolate />);
    const newEnd = screen.getByLabelText('Gradient end');
    fireEvent.pointerMove(newEnd, { clientX: 80, clientY: 50, pointerId: 1 });
    fireEvent.pointerUp(newEnd, { clientX: 80, clientY: 50, pointerId: 1 });
    expect(ends).toEqual(['cancel']);
    expect(seen).toHaveLength(written);
  });

  it('keeps bounds, local, and world handles on their own cameras on a parallax layer', () => {
    const camera: View = { x: 100, y: 0, scale: { x: 1, y: 1 } };
    const units = ['bounds', 'local', 'world'] as const;
    for (const unit of units) {
      const paint = { ...BOUNDS_RAMP, units: unit, to: { x: unit === 'bounds' ? 1 : 200, y: 0 } } as const;
      const scene = sceneWith(BOX, { fill: { paint } });
      scene.setLayerParallax('main', { pan: 0.5 });
      const { unmount } = render(<Overlay scene={scene} slot="fill" seen={[]} view={camera} />);
      expectAt('Gradient end', unit === 'world' ? 100 : 150, 0);
      unmount();
    }
  });

  it('follows an uncontrolled camera without a parent render', async () => {
    let camera: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const paint = { ...BOUNDS_RAMP, units: 'world', to: { x: 200, y: 0 } } as const;
    const scene = sceneWith(BOX, { fill: { paint } });
    render(<Overlay scene={scene} slot="fill" seen={[]} view={() => camera} />);
    expectAt('Gradient end', 200, 0);
    camera = { x: 50, y: 0, scale: { x: 2, y: 2 } };
    await waitFor(() => expectAt('Gradient end', 300, 0));
  });

  it.each([
    { width: 200, height: 0, change: { x: 0.5, y: 0.25 } },
    { width: 0, height: 100, change: { x: 0.25, y: 0.5 } },
  ])('edits the live axis of a flat bounds gradient $width × $height', ({ width, height, change }) => {
    const point = { x: 0.25, y: 0.25 };
    const gradients: [GradientPaint, string, string][] = [
      [{ ...BOUNDS_RAMP, to: point }, 'Gradient end', 'to'],
      [{ kind: 'radial-gradient', center: point, radius: 0.25, stops: STOPS, units: 'bounds' }, 'Gradient center', 'center'],
      [{ kind: 'conic-gradient', center: point, angle: 0, stops: STOPS, units: 'bounds' }, 'Gradient center', 'center'],
    ];
    for (const [paint, label, field] of gradients) {
      const seen: Record<string, unknown>[] = [];
      const scene = sceneWith({ ...BOX, width, height }, { stroke: { paint, width: 2 } });
      const { unmount } = render(<Overlay scene={scene} slot="stroke" seen={seen} />);
      drag(label, { x: width / 2, y: height / 2 });
      expect(seen.at(-1)).toMatchObject({ paint: { units: 'bounds', [field]: change } });
      unmount();
    }
  });

  it('commits through setStroke when the slot is the stroke', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(BOX, { stroke: { paint: BOUNDS_RAMP, width: 2 } });
    render(<Overlay scene={scene} slot="stroke" seen={seen} />);
    drag('Gradient end', { x: 100, y: 0 });

    expect(seen.at(-1)).toMatchObject({
      action: 'setStroke',
      paint: { to: { x: 0.5, y: 0 }, units: 'bounds' },
    });
  });

  it('puts mesh handles on the node box for a mesh fill', () => {
    const scene = sceneWith(BOX, { fill: { paint: seedMeshPatch('#3366ccff') as unknown as Paint } });
    render(<Overlay scene={scene} slot="fill" seen={[]} />);
    expectAt('Patch 1 corner 3', 200, 100);
    expect(screen.queryByLabelText('Gradient start')).toBeNull();
  });

  it('commits a dragged mesh corner through setFill in the bounds frame', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(BOX, { fill: { paint: seedMeshPatch('#3366ccff') as unknown as Paint } });
    render(<Overlay scene={scene} slot="fill" seen={seen} />);
    drag('Patch 1 corner 3', { x: 100, y: 50 });

    const last = seen.at(-1) as { action: string; paint: MeshGradientPaint };
    expect(last.action).toBe('setFill');
    expect(last.paint.kind).toBe('mesh-gradient');
    expect(last.paint.units).toBe('bounds');
    expect(last.paint.patches[0].points[6]).toEqual({ x: 0.5, y: 0.5 });
  });
});

describe('SceneGradientHandles — the paint keeps its units', () => {
  const ramp = (units: PaintUnits | undefined, from: { x: number; y: number }, to: { x: number; y: number }): GradientPaint => ({
    kind: 'linear-gradient', from, to, stops: STOPS, ...(units === undefined ? {} : { units }),
  });
  const ZOOMED: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };
  const TURNED: RectPose = { x: 0, y: 0, width: 100, height: 100, rotation: Math.PI / 2 };

  for (const units of ['screen', undefined] as const) {
    it(`leaves ${units ?? 'unitless'} paint in surface pixels under a zoomed view, and writes it back so`, () => {
      const seen: Record<string, unknown>[] = [];
      const scene = sceneWith(TURNED, { fill: { paint: ramp(units, { x: 20, y: 20 }, { x: 100, y: 20 }) } });
      render(<Overlay scene={scene} slot="fill" seen={seen} view={ZOOMED} />);
      expectAt('Gradient start', 20, 20);
      expectAt('Gradient end', 100, 20);
      drag('Gradient end', { x: 150, y: 20 });
      const last = seen.at(-1) as { paint: GradientPaint };
      expect(last.paint).toMatchObject({ from: { x: 20, y: 20 }, to: { x: 150, y: 20 } });
      expect('units' in last.paint ? last.paint.units : undefined).toBe(units);
    });
  }

  it('projects world paint through the view alone, not the node\'s turn, and writes it in world units', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(TURNED, { fill: { paint: ramp('world', { x: 0, y: 0 }, { x: 100, y: 0 }) } });
    render(<Overlay scene={scene} slot="fill" seen={seen} view={ZOOMED} />);
    expectAt('Gradient start', 0, 0);
    expectAt('Gradient end', 200, 0);
    drag('Gradient end', { x: 100, y: 0 });
    expect(seen.at(-1)).toMatchObject({ paint: { from: { x: 0, y: 0 }, to: { x: 50, y: 0 }, units: 'world' } });
  });

  it('turns local paint with the node and zooms it with the view, and writes it in local units', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(TURNED, { fill: { paint: ramp('local', { x: 0, y: 0 }, { x: 100, y: 0 }) } });
    render(<Overlay scene={scene} slot="fill" seen={seen} view={ZOOMED} />);
    // The quarter turn swings the ramp down the box's right edge; the view doubles it.
    expectAt('Gradient start', 200, 0);
    expectAt('Gradient end', 200, 200);
    drag('Gradient end', { x: 200, y: 100 });
    const last = seen.at(-1) as { paint: GradientPaint & { from: { x: number; y: number }; to: { x: number; y: number } } };
    expect(last.paint.units).toBe('local');
    expect(last.paint.to.x).toBeCloseTo(50, 6);
    expect(last.paint.to.y).toBeCloseTo(0, 6);
  });

  it('keeps bounds paint on a turned, zoomed node in bounds units', () => {
    const seen: Record<string, unknown>[] = [];
    const scene = sceneWith(TURNED, { fill: { paint: BOUNDS_RAMP } });
    render(<Overlay scene={scene} slot="fill" seen={seen} view={ZOOMED} />);
    expectAt('Gradient start', 200, 0);
    expectAt('Gradient end', 200, 200);
    drag('Gradient end', { x: 200, y: 100 });
    const last = seen.at(-1) as { paint: GradientPaint & { to: { x: number; y: number } } };
    expect(last.paint.units).toBe('bounds');
    expect(last.paint.to.x).toBeCloseTo(0.5, 6);
    expect(last.paint.to.y).toBeCloseTo(0, 6);
  });
});
