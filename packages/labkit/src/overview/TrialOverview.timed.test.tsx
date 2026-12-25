import { render } from '@testing-library/react';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CanvasStack } from '../canvas/CanvasStack';
import type { DragState } from '../dragdrop/DragDropRuntime';
import { withDragFeedback } from '../dragdrop/feedbackLayer';
import type { CanvasLayerDescriptor } from '../canvas/useLayerScheduler';
import { TrialOverview } from './TrialOverview';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('<TrialOverview> over a canvas stack', () => {
  it("repaints a timed layer on each of the stack's ticks", async () => {
    // Every 2D call a no-op; the stack paints on its frame loop, so a call made inside a tick is the overview's.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return new Proxy({}, { get: (_t, key) => (key === 'canvas' ? this : () => {}) }) as never;
    });
    const moving: CanvasLayerDescriptor = {
      id: 'moving',
      visible: true,
      timed: true,
      render: vi.fn(),
    };
    const listeners = new Set<() => void>();
    const ticks = (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    };
    const { container } = render(
      <CanvasStack
        layers={[moving]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={vi.fn()}
        ticks={ticks}
      >
        <TrialOverview width={200} height={150} />
      </CanvasStack>,
      { wrapper: withIcons },
    );
    const overview = container.querySelector('.lk-overview__canvas');
    expect(overview).not.toBeNull();
    expect(listeners.size).toBeGreaterThan(0);
    vi.mocked(moving.render).mockClear();
    for (const fn of [...listeners]) fn();
    expect(moving.render).toHaveBeenCalled();
  });

  it('draws each layer on a canvas of its own, so one clearing its own paint leaves the one below', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return new Proxy({}, { get: (_t, key) => (key === 'canvas' ? this : () => {}) }) as never;
    });
    const drawnOn = new Map<string, Set<HTMLCanvasElement>>();
    const layer = (id: string): CanvasLayerDescriptor => ({
      id,
      visible: true,
      render: (ctx) => {
        const { canvas } = ctx;
        if (!canvas.closest('.lk-overview')) return;
        drawnOn.set(id, (drawnOn.get(id) ?? new Set()).add(canvas));
      },
    });
    render(
      <CanvasStack
        layers={[layer('background'), layer('foreground')]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={vi.fn()}
      >
        <TrialOverview width={200} height={150} />
      </CanvasStack>,
      { wrapper: withIcons },
    );
    const [background] = drawnOn.get('background') ?? [];
    const [foreground] = drawnOn.get('foreground') ?? [];
    expect(background).toBeDefined();
    expect(foreground).toBeDefined();
    expect(background).not.toBe(foreground);
  });

  it('paints the layers after one that throws, as the stack does', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return new Proxy({}, { get: (_t, key) => (key === 'canvas' ? this : () => {}) }) as never;
    });
    const painted: string[] = [];
    const layer = (id: string, fails = false): CanvasLayerDescriptor => ({
      id,
      visible: true,
      render: (ctx) => {
        if (!ctx.canvas.closest('.lk-overview')) return;
        if (fails) throw new Error('broken layer');
        painted.push(id);
      },
    });
    render(
      <CanvasStack
        layers={[layer('broken', true), layer('after')]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={vi.fn()}
      >
        <TrialOverview width={200} height={150} />
      </CanvasStack>,
      { wrapper: withIcons },
    );
    expect(painted).toContain('after');
  });

  it('gives a timed layer an empty path on each tick, so it strokes only its own segment', () => {
    // A path that beginPath empties and lineTo extends; each stroke records how many segments it drew.
    const strokes = new Map<HTMLCanvasElement, number[]>();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      const canvas = this;
      let path = 0;
      const ctx: Record<string, unknown> = {
        canvas,
        beginPath: () => {
          path = 0;
        },
        lineTo: () => {
          path += 1;
        },
        stroke: () => {
          strokes.set(canvas, [...(strokes.get(canvas) ?? []), path]);
        },
      };
      return new Proxy(ctx, { get: (t, key) => t[key as string] ?? (() => {}) }) as never;
    });
    const moving: CanvasLayerDescriptor = {
      id: 'moving',
      visible: true,
      timed: true,
      render: (ctx) => {
        ctx.lineTo(1, 1);
        ctx.stroke();
      },
    };
    const listeners = new Set<() => void>();
    const ticks = (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    };
    const { container } = render(
      <CanvasStack
        layers={[moving]}
        view={{ zoom: 1, pan: { x: 0, y: 0 } }}
        onViewChange={vi.fn()}
        ticks={ticks}
      >
        <TrialOverview width={200} height={150} />
      </CanvasStack>,
      { wrapper: withIcons },
    );
    for (const fn of [...listeners]) fn();
    for (const fn of [...listeners]) fn();
    const canvas = container.querySelector<HTMLCanvasElement>(
      '.lk-overview__canvas:not(.lk-overview__chrome)',
    );
    expect(canvas).not.toBeNull();
    const drawn = strokes.get(canvas as HTMLCanvasElement) ?? [];
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn.every((n) => n === 1)).toBe(true);
  });

  describe("tells labkit's own layers from the instrument's by where they were made, not by their ids", () => {
    const layerCanvases = (container: HTMLElement) =>
      container.querySelectorAll('.lk-overview .lk-overview__canvas:not(.lk-overview__chrome)')
        .length;
    const drag = {
      item: {},
      from: document.body,
      screenPos: { x: 0, y: 0 },
      feedback: { ok: true },
    } as unknown as DragState;
    const plain = (id: string): CanvasLayerDescriptor => ({ id, visible: true, render: () => {} });

    function overviewOf(layers: CanvasLayerDescriptor[]) {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
        this: HTMLCanvasElement,
      ) {
        return new Proxy({}, { get: (_t, key) => (key === 'canvas' ? this : () => {}) }) as never;
      });
      return render(
        <CanvasStack
          layers={layers}
          view={{ zoom: 1, pan: { x: 0, y: 0 } }}
          onViewChange={vi.fn()}
        >
          <TrialOverview width={200} height={150} />
        </CanvasStack>,
        { wrapper: withIcons },
      ).container;
    }

    it("draws an instrument layer whose id starts with labkit's prefix", () => {
      expect(layerCanvases(overviewOf([plain('__lk_grid')]))).toBe(1);
    });

    it('leaves the drop ring out', () => {
      const layers = withDragFeedback([plain('marks')], drag, { current: null });
      expect(layers).toHaveLength(2);
      expect(layerCanvases(overviewOf(layers))).toBe(1);
    });

    it("leaves the drop ring out when an instrument layer took the ring's id", () => {
      let inOverview = false;
      const instrument: CanvasLayerDescriptor = {
        id: '__lk_drag_feedback',
        visible: true,
        render: (ctx) => {
          if (ctx.canvas.closest('.lk-overview')) inOverview = true;
        },
      };
      const layers = withDragFeedback([instrument], drag, { current: null });
      expect(layers.map((l) => l.id)).toEqual(['__lk_drag_feedback', '___lk_drag_feedback']);
      expect(layerCanvases(overviewOf(layers))).toBe(1);
      expect(inOverview).toBe(true);
    });
  });
});
