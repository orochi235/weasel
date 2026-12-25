// apps/site/demos/__tests__/SceneScrollerDemo.test.tsx
import { describe, it, expect, afterEach, beforeAll, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import type { View } from '@weasel-js/core';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { DemoFrame } from '../../DemoFrame';
import { SceneScrollerDemo } from '../SceneScrollerDemo';
import { WORLD } from '../platformer/worldLevel';
import { tileNodes } from '../platformer/sceneWorld';
import { CAM_SCALE } from '../platformer/camera';
import type { Input } from '../platformer/physics';

// The callouts layer is the demo's own window onto the camera: the canvas
// hands it the view it is painting with. Wrapping it counts paints and
// captures those views without touching the demo.
const paintedViews: View[] = [];

vi.mock('../platformer/skin', async (importOriginal) => {
  const real = await importOriginal<typeof import('../platformer/skin')>();
  return {
    ...real,
    drawCallouts: (...args: Parameters<typeof real.drawCallouts>) => {
      paintedViews.push(args[1]);
      return real.drawCallouts(...args);
    },
  };
});

let gamesBuilt = 0;
let lastGame: { outcome: 'playing' | 'won' | 'lost' } | null = null;
vi.mock('../platformer/world', async (importOriginal) => {
  const real = await importOriginal<typeof import('../platformer/world')>();
  return { ...real, freshGame: () => { gamesBuilt++; return (lastGame = real.freshGame()); } };
});

// The demo's own input reader, as its frame loop calls it.
let readInput!: () => Input;
vi.mock('../platformer/useInput', async (importOriginal) => {
  const real = await importOriginal<typeof import('../platformer/useInput')>();
  return { usePlatformerInput: (...args: Parameters<typeof real.usePlatformerInput>) => (readInput = real.usePlatformerInput(...args)) };
});

// The demo keeps its scene to itself; capture it to read the history.
const scenes: { historyEntries(): readonly unknown[]; nodes: ReadonlyMap<unknown, { id: unknown; pose: unknown }> }[] = [];

vi.mock('@weasel-js/core', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...real,
    useScene: ((...args: Parameters<typeof real.useScene>) => {
      const scene = real.useScene(...args);
      scenes.push(scene);
      return scene;
    }) as typeof real.useScene,
  };
});

// Without a context that answers like WebGL2 the paint bails before any layer
// draws, and `paintedViews` would stay empty for the wrong reason.
beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
  };
  const original = proto.getContext;
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
  // The canvas fills its stage, and jsdom measures every box 0×0, which paints nothing.
  const box = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ x: 0, y: 0, left: 0, top: 0, right: 720, bottom: 405, width: 720, height: 405, toJSON() {} }) as DOMRect,
  );
  return () => { proto.getContext = original; box.mockRestore(); };
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  paintedViews.length = 0;
  scenes.length = 0;
});

// jsdom stamps a frame with its own wall clock, so on a loaded machine six frames can outlast the
// demo's 200 ms stats readout and its commit lands on a count. These frames run on a virtual clock.
const pending = new Map<number, FrameRequestCallback>();
let frameTime = 0;
let nextHandle = 0;
const runFramesVirtually = () => {
  frameTime = 0;
  pending.clear();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => (pending.set(++nextHandle, cb), nextHandle));
  vi.stubGlobal('cancelAnimationFrame', (handle: number) => pending.delete(handle));
};
const virtualFrame = () => act(async () => {
  frameTime += 1000 / 60;
  const due = [...pending.values()];
  pending.clear();
  for (const cb of due) cb(frameTime);
});

describe('SceneScrollerDemo', () => {
  it('mounts without throwing', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<SceneScrollerDemo />);
    expect(screen.getByRole('button', { name: /click to start/i })).toBeTruthy();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('builds its game state once per run, not on every render', () => {
    gamesBuilt = 0;
    const { rerender } = render(<SceneScrollerDemo />);
    rerender(<SceneScrollerDemo />);
    rerender(<SceneScrollerDemo />);
    expect(gamesBuilt).toBe(1);
  });

  it('centers each question mark on its block', () => {
    // A text node aligns inside its pose box, so the mark shares the block's box.
    const nodes = tileNodes(WORLD);
    const marks = nodes.filter((n) => String(n.id).endsWith(':mark'));
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) {
      const block = nodes.find((n) => n.id === String(mark.id).slice(0, -':mark'.length))!;
      expect(mark.pose).toEqual(block.pose);
    }
  });

  it('runs frames without throwing', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<SceneScrollerDemo />);
    for (let i = 0; i < 5; i++) {
      await act(async () => {
        await new Promise((r) => requestAnimationFrame(() => r(null)));
      });
    }
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('writes its frames without recording history', async () => {
    runFramesVirtually();
    const { container } = render(<SceneScrollerDemo />);
    fireEvent.focus(container.querySelector('canvas')!);
    const paintsBefore = paintedViews.length;
    for (let i = 0; i < 6; i++) await virtualFrame();

    expect(paintedViews.length - paintsBefore).toBeGreaterThanOrEqual(6);
    expect(scenes.at(-1)!.historyEntries()).toHaveLength(0);
  });

  it('starts the run when the canvas takes focus, but not the toolbar', () => {
    const { container } = render(<SceneScrollerDemo />);
    const toggle = () => screen.getByRole('button', { name: /^click to (start|pause)$/i });
    expect(toggle().textContent).toBe('click to start');

    fireEvent.focus(toggle());
    expect(toggle().textContent).toBe('click to start');

    const canvas = container.querySelector('canvas');
    expect(canvas).toBeTruthy();
    fireEvent.focus(canvas!);
    expect(toggle().textContent).toBe('click to pause');
  });

  it('takes keys typed on the canvas, and leaves the resize handle its own', () => {
    runFramesVirtually();
    const { container } = render(<DemoFrame><SceneScrollerDemo /></DemoFrame>);
    const press = (el: Element) => {
      fireEvent.keyDown(el, { code: 'ArrowRight', key: 'ArrowRight' });
      fireEvent.keyDown(el, { code: 'Space', key: ' ' });
    };
    press(container.querySelector('.ckd-demo-resize[data-axis="both"]')!);
    expect(readInput()).toEqual({ left: false, right: false, jumpHeld: false, jumpPressed: false });
    press(container.querySelector('canvas')!);
    expect(readInput()).toEqual({ left: false, right: true, jumpHeld: true, jumpPressed: true });
  });

  it('advances the camera without re-rendering the demo', async () => {
    runFramesVirtually();
    let commits = 0;
    render(
      <Profiler id="scroller" onRender={() => { commits++; }}>
        <SceneScrollerDemo />
      </Profiler>,
    );
    await virtualFrame();
    const before = commits;
    const paintsBefore = paintedViews.length;

    // Six simulated frames.
    for (let i = 0; i < 6; i++) await virtualFrame();

    // Guard: the loop really ran and really painted, six times, with the
    // demo's camera rather than the identity view.
    expect(paintedViews.length - paintsBefore).toBeGreaterThanOrEqual(6);
    expect(paintedViews.at(-1)!.scale).toEqual({ x: CAM_SCALE, y: CAM_SCALE });

    expect(commits).toBe(before);
  });

  it('spawns each walker of a swarm at a spot of its own', () => {
    render(<SceneScrollerDemo />);
    const scene = scenes.at(-1)!;
    const walkers = () => [...scene.nodes.values()].filter((n) => /^enemy:\d+$/.test(String(n.id)));
    const before = new Set(walkers().map((n) => n.id));
    fireEvent.click(screen.getByRole('button', { name: 'swarm +40' }));
    const added = walkers().filter((n) => !before.has(n.id));
    const spots = new Set(added.map((n) => { const p = n.pose as { x: number; y: number }; return `${p.x},${p.y}`; }));
    expect(added.length).toBeGreaterThan(20);
    expect(spots.size).toBe(added.length);
  });

  it('keeps a pause when focus comes back to the canvas', () => {
    const { container } = render(<SceneScrollerDemo />);
    const canvas = container.querySelector('canvas')!;
    fireEvent.focus(canvas);
    fireEvent.click(screen.getByRole('button', { name: 'click to pause' }));
    fireEvent.blur(canvas);
    fireEvent.focus(canvas);
    expect(screen.getByRole('button', { name: 'click to resume' })).toBeTruthy();
  });

  it('hands the canvas focus when the toolbar starts or resumes the run', () => {
    const { container } = render(<SceneScrollerDemo />);
    const canvas = container.querySelector('canvas')!;
    const start = screen.getByRole('button', { name: 'click to start' });
    start.focus();
    fireEvent.click(start);
    expect(document.activeElement).toBe(canvas);
    expect(screen.getByRole('button', { name: 'click to pause' })).toBeTruthy();

    const pause = screen.getByRole('button', { name: 'click to pause' });
    pause.focus();
    fireEvent.click(pause);
    fireEvent.click(screen.getByRole('button', { name: 'click to resume' }));
    expect(document.activeElement).toBe(canvas);
    expect(screen.getByRole('button', { name: 'click to pause' })).toBeTruthy();
  });

  it.each(['won', 'lost'] as const)('stops offering start or pause once the run is %s', async (outcome) => {
    runFramesVirtually();
    const { container } = render(<SceneScrollerDemo />);
    fireEvent.focus(container.querySelector('canvas')!);
    await virtualFrame();
    lastGame!.outcome = outcome;
    await virtualFrame();
    const toggle = screen.getByRole('button', { name: 'run over' });
    expect(toggle.hasAttribute('disabled') || toggle.getAttribute('aria-disabled') === 'true').toBe(true);
    fireEvent.click(toggle);
    expect(screen.queryByRole('button', { name: /^click to / })).toBeNull();
  });
});
