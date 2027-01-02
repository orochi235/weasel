import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { RIGID_POSE_COMPOSITION, worldPosesOf, type SceneCanvasApi } from '@weasel-js/core';
import { diagramViewBounds, fitDiagram, useDiagramFit, type DiagramFit } from './diagramFit';
import { diagramScene } from './fromData';

describe('fitDiagram', () => {
  it('takes in a route that runs past every node box', () => {
    const specs = diagramScene({
      nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 0, y: 0 } }, { id: 'b', lines: [], width: 40, height: 40, at: { x: 200, y: 0 } }],
      edges: [{ from: 'a', to: 'b', waypoints: [{ x: 20, y: 300 }, { x: 220, y: 300 }] }],
    }, { layout: 'none' });
    const box = { width: 400, height: 200 };
    const view = fitDiagram(specs, box)!;
    expect(view.y + box.height / view.scale.y).toBeGreaterThanOrEqual(300);
  });

  it("takes in a port label drawn past its node's box", () => {
    const specs = diagramScene({
      nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 0, y: 0 }, portLabels: { e: 'a long output name' } }],
      edges: [],
    }, { layout: 'none' });
    const bounds = diagramViewBounds(specs, 0)!;
    expect(bounds.x + bounds.width).toBeGreaterThan(60);
  });

  it('takes in an end label drawn past the box its edge ends on', () => {
    const specs = diagramScene({
      nodes: [{ id: 'a', lines: [], width: 20, height: 20, at: { x: 0, y: 0 } }, { id: 'b', lines: [], width: 20, height: 20, at: { x: 0, y: 200 } }],
      edges: [{ from: 'a', to: 'b', router: 'straight', endLabels: { to: 'a long end label' } }],
    }, { layout: 'none' });
    const bounds = diagramViewBounds(specs, 0)!;
    expect(bounds.x + bounds.width).toBeGreaterThan(60);
  });

  it('takes in the corners of a turned body', () => {
    const specs = diagramScene({ nodes: [{ id: 'a', lines: [], width: 200, height: 20, at: { x: 0, y: 0 } }], edges: [] }, { layout: 'none' });
    const turned = specs.map((s) => (s.id === 'a' ? { ...s, pose: { ...(s.pose as object), rotation: Math.PI / 2 } } : s));
    const bounds = diagramViewBounds(turned as never, 0)!;
    // Turned a quarter about its center, it runs its width up and down from there.
    const { y, width, height } = specs.find((s) => s.id === 'a')!.pose as { y: number; width: number; height: number };
    expect(bounds.y).toBeCloseTo(y + height / 2 - width / 2);
    expect(bounds.y + bounds.height).toBeCloseTo(y + height / 2 + width / 2);
  });

  it('keeps a fit inside bounds, centering a diagram smaller than the box', () => {
    const specs = diagramScene({ nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 0, y: 0 } }], edges: [] }, { layout: 'none' });
    const bounds = diagramViewBounds(specs, 10)!;
    expect(bounds).toEqual({ x: -10, y: -10, width: 60, height: 60 });
    const view = fitDiagram(specs, { width: 400, height: 200 }, { anchor: 'start', bounds })!;
    expect(view.x + 200 / view.scale.x).toBeCloseTo(20);
    expect(view.y + 100 / view.scale.y).toBeCloseTo(20);
  });

  it('opens at a minScale above 1 unless maxScale says less', () => {
    const specs = diagramScene({ nodes: [{ id: 'a', lines: [], width: 100, height: 20, at: { x: 0, y: 0 } }], edges: [] }, { layout: 'none' });
    const scale = (fit: DiagramFit, width = 160) => fitDiagram(specs, { width, height: 200 }, { padding: 0, ...fit })!.scale.x;
    expect(scale({ minScale: 1.5 })).toBe(1.5);
    expect(scale({ minScale: 1.5 }, 120)).toBe(1.5);
    expect(scale({ minScale: 0.5 })).toBe(1);
    expect(scale({ minScale: 1.5, maxScale: 1.2 })).toBe(1.2);
  });
});

describe('useDiagramFit', () => {
  it('frames the nodes current() gives at the world poses they are drawn at', () => {
    const specs = diagramScene({
      nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 600, y: 400 } }],
      edges: [],
      containers: [{ id: 'box', role: 'container', members: ['a'], box: { x: 500, y: 300, width: 300, height: 200 } }],
    }, { layout: 'none' });
    expect(specs.find((s) => s.id === 'a')?.parent).toBe('box');
    const world = worldPosesOf(specs as never, RIGID_POSE_COMPOSITION);
    const drawn = specs.map((s) => ({ ...s, pose: world.get(s.id ?? '') ?? s.pose }));
    const setView = vi.fn();
    const canvasRef = { current: { getView: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), setView } as unknown as SceneCanvasApi };
    const size = { width: 400, height: 300 };
    const { result } = renderHook(() => useDiagramFit({
      canvasRef, specs, current: () => drawn, controlled: false, size, fit: {}, extra: undefined,
    }));
    act(() => result.current.fitNow());
    expect(setView).toHaveBeenLastCalledWith(fitDiagram(specs, size));
  });

  it('keeps the opening fit inside bounds given after mount', () => {
    const specs = diagramScene({ nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 0, y: 0 } }], edges: [] }, { layout: 'none' });
    const size = { width: 400, height: 200 };
    let view = fitDiagram(specs, size)!;
    const setView = vi.fn((next: typeof view) => { view = next; });
    const canvasRef = { current: { getView: () => view, setView } as unknown as SceneCanvasApi };
    // Smaller than the box, so the canvas would center its view on them.
    const bounds = { x: 100, y: 100, width: 60, height: 60 };
    const { rerender } = renderHook(({ fit }) => useDiagramFit({
      canvasRef, specs, current: () => specs, controlled: false, size, fit, extra: undefined,
    }), { initialProps: { fit: {} as DiagramFit } });
    expect(setView).not.toHaveBeenCalled();
    rerender({ fit: { bounds } });
    expect(setView).toHaveBeenLastCalledWith({ x: -70, y: 30, scale: { x: 1, y: 1 } });
  });

  it('refits a resized box to where the nodes stand, not where the specs put them', () => {
    const specs = diagramScene({ nodes: [{ id: 'a', lines: [], width: 40, height: 40, at: { x: 0, y: 0 } }], edges: [] }, { layout: 'none' });
    // Where a live layout run left the node, with the specs never written back.
    const moved = specs.map((s) => (s.id === 'a' ? { ...s, pose: { x: 1000, y: 800, width: 40, height: 40 } } : s));
    let drawn: readonly typeof specs[number][] = specs;
    let view = fitDiagram(specs, { width: 400, height: 200 })!;
    const setView = vi.fn((next: typeof view) => { view = next; });
    const canvasRef = { current: { getView: () => view, setView } as unknown as SceneCanvasApi };
    const { rerender } = renderHook(({ size }) => useDiagramFit({
      canvasRef, specs, current: () => drawn, controlled: false, size, fit: {}, extra: undefined,
    }), { initialProps: { size: { width: 400, height: 200 } } });
    drawn = moved;
    rerender({ size: { width: 500, height: 300 } });
    expect(setView).toHaveBeenLastCalledWith(fitDiagram(moved, { width: 500, height: 300 }));
  });
});
