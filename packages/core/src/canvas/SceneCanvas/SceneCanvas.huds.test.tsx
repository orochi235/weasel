/**
 * `<SceneCanvas>`'s dev HUDs: that each flag mounts its widget, that the
 * readouts convert the pointer the way the canvas does, and where a HUD pins
 * itself when the canvas paints into a caller's element.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { createRef } from 'react';
import { render, act, cleanup } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { SceneCanvas } from './SceneCanvas';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import type { WorldPoint } from '@weasel-js/routing';

type P = { x: number; y: number; width: number; height: number };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

const makeScene = () => createScene<Record<string, never>, 'main', P>({ systemLayers: [{ id: 'main' }] });

async function mount(ui: React.ReactElement): Promise<HTMLElement> {
  let container!: HTMLElement;
  // Each HUD renders nothing until its effect resolves an anchor.
  await act(async () => { ({ container } = render(ui)); });
  return container;
}

describe('<SceneCanvas> HUDs', () => {
  it('renders no HUD when no flag is set', async () => {
    const container = await mount(<SceneCanvas scene={makeScene()} width={200} height={200} />);
    expect(container.querySelectorAll('div').length).toBe(0);
  });

  it('renders the cursor-coords HUD when cursorCoordsHud is set', async () => {
    const container = await mount(
      <SceneCanvas scene={makeScene()} width={200} height={200} cursorCoordsHud />,
    );
    expect(container.querySelectorAll('div').length).toBeGreaterThan(0);
  });

  it('renders the pick HUD when pickHud is set', async () => {
    const container = await mount(<SceneCanvas scene={makeScene()} width={200} height={200} pickHud />);
    expect(container.querySelectorAll('div').length).toBeGreaterThan(0);
  });

  it('renders the modality HUD when modalityHud is set', async () => {
    const container = await mount(
      <SceneCanvas scene={makeScene()} width={200} height={200} modalityHud />,
    );
    expect(container.querySelectorAll('div').length).toBeGreaterThan(0);
  });

  it('both readouts convert the pointer through the clientToWorld prop', async () => {
    const pickEvery = vi.fn((_world: WorldPoint): string[] => []);
    const container = await mount(
      <SceneCanvas
        scene={makeScene()}
        width={200}
        height={200}
        cursorCoordsHud
        pickHud
        geometry={{ pickEvery }}
        worldToClient={(_canvas, x, y) => [x - 1000, y - 2000]}
          clientToWorld={(_canvas, cx, cy) => [cx + 1000, cy + 2000]}
      />,
    );
    await act(async () => {
      const ev = new Event('pointermove', { bubbles: true });
      Object.defineProperties(ev, { clientX: { value: 0 }, clientY: { value: 0 } });
      document.dispatchEvent(ev);
    });
    expect(pickEvery).toHaveBeenCalledWith({ x: 1000, y: 2000 });
    expect(container.textContent).toContain('(1000.0, 2000.0)');
  });
});

describe('<SceneCanvas> HUDs over a declared view', () => {
  it("convert and pick through the view under the pointer, not the canvas's own camera", async () => {
    const rect = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { x: 0, y: 0, left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200, toJSON: () => ({}) } as DOMRect,
    );
    const pickEvery = vi.fn((_world: WorldPoint): string[] => []);
    const container = await mount(
      <SceneCanvas
        scene={makeScene()}
        width={300}
        height={200}
        cursorCoordsHud
        pickHud
        geometry={{ pickEvery }}
        views={[{ id: 'panel', bounds: { x: 100, y: 0, width: 100, height: 100 }, defaultView: { x: 1000, y: 0, scale: { x: 1, y: 1 } } }]}
      />,
    );
    await act(async () => {
      const ev = new Event('pointermove', { bubbles: true });
      Object.defineProperties(ev, { clientX: { value: 150 }, clientY: { value: 50 } });
      document.dispatchEvent(ev);
    });
    expect(pickEvery.mock.calls.at(-1)?.[0]).toEqual({ x: 1050, y: 50 });
    expect((pickEvery.mock.calls.at(-1) as unknown[] | undefined)?.[1]).toMatchObject({ viewId: 'panel' });
    expect(container.textContent).toContain('(1050.0, 50.0)');
    rect.mockRestore();
  });
});

describe('<SceneCanvas> HUDs when detached', () => {
  it('renders the cursor-coords HUD even with no canvas of its own', async () => {
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);

    const container = await mount(
      <SceneCanvas
        scene={makeScene()}
        width={200}
        height={200}
        paintInto={{ canvas: shared, x: 0, y: 0 }}
        inputElement={input}
        cursorCoordsHud
      />,
    );

    // The HUD is the only thing this render can produce: detached, the canvas
    // renders no element of its own.
    expect(container.querySelectorAll('div').length).toBeGreaterThan(0);
    expect(container.querySelector('canvas')).toBeNull();

    shared.remove();
    input.remove();
  });

  it('holds the HUD until the input element arrives', async () => {
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    document.body.append(shared, input);
    const scene = makeScene();
    const pane = (inputElement: HTMLElement | null) => (
      <SceneCanvas
        scene={scene}
        width={200}
        height={200}
        paintInto={{ canvas: shared, x: 0, y: 0 }}
        inputElement={inputElement}
        cursorCoordsHud
      />
    );

    let view!: ReturnType<typeof render>;
    await act(async () => { view = render(pane(null)); });
    expect(view.container.querySelectorAll('div').length).toBe(0);
    await act(async () => { view.rerender(pane(input)); });
    expect(view.container.querySelectorAll('div').length).toBeGreaterThan(0);

    shared.remove();
    input.remove();
  });

  it('anchors a detached HUD to the input box, not to the shared container', async () => {
    const host = document.createElement('div');
    const shared = document.createElement('canvas');
    const input = document.createElement('div');
    host.append(shared, input);
    document.body.append(host);

    const measured: Element[] = [];
    for (const [el, rect] of [
      [host, { left: 0, top: 0, width: 820, height: 400 }],
      [input, { left: 400, top: 0, width: 380, height: 360 }],
    ] as const) {
      el.getBoundingClientRect = () => {
        measured.push(el);
        return {
          ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height,
        } as DOMRect;
      };
    }

    await mount(
      <SceneCanvas
        scene={makeScene()}
        width={380}
        height={360}
        paintInto={{ canvas: shared, x: 400, y: 0 }}
        inputElement={input}
        cursorCoordsHud
      />,
    );

    // The anchor measured the pane, not the strip it sits in. Both panes'
    // HUDs would otherwise resolve to the same corner.
    expect(measured).toContain(input);
    expect(measured).not.toContain(host);

    host.remove();
  });
});

describe('<SceneCanvas> HUDs after paint', () => {
  function withFrameClock() {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    const { gl } = createGLRecorder();
    const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((kind) => kind === 'webgl2' ? gl : null);
    return () => {
      cleanup();
      context.mockRestore();
      vi.useRealTimers();
    };
  }

  it('reports zero fps once a demand-painted canvas goes idle', async () => {
    const restore = withFrameClock();
    try {
      const api = createRef<SceneCanvasApi>();
      const container = await mount(<SceneCanvas ref={api} scene={makeScene()} width={200} height={200} cursorCoordsHud />);
      const painted = vi.fn();
      api.current!.subscribeFrame(painted);
      await act(async () => {
        api.current!.requestRedraw();
        await vi.advanceTimersByTimeAsync(1024);
      });
      expect(painted).toHaveBeenCalledTimes(1);
      expect(container.querySelector('dd')?.textContent).toBe('1');
      await act(async () => { await vi.advanceTimersByTimeAsync(1024); });
      expect(container.querySelector('dd')?.textContent).toBe('0');
    } finally {
      restore();
    }
  });

  it('refreshes picks under a still cursor when a layer is hidden', async () => {
    const restore = withFrameClock();
    const rect = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(
      { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, toJSON: () => ({}) },
    );
    try {
      const scene = makeScene();
      scene.batch('seed', () => {
        scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 100, height: 100 } });
      });
      const ui = (visible: boolean) => (
        <SceneCanvas scene={scene} width={200} height={200} pickHud layerVisibility={{ 'scene:main': visible }} />
      );
      const { container, rerender } = render(ui(true));
      await act(async () => { await vi.advanceTimersByTimeAsync(48); });
      act(() => {
        const ev = new Event('pointermove', { bubbles: true });
        Object.defineProperties(ev, { clientX: { value: 10 }, clientY: { value: 10 } });
        document.dispatchEvent(ev);
      });
      expect(container.textContent).toContain('pickEvery (1)');
      rerender(ui(false));
      await act(async () => { await vi.advanceTimersByTimeAsync(48); });
      expect(container.textContent).toContain('pickEvery (0)');
    } finally {
      rect.mockRestore();
      restore();
    }
  });
});
