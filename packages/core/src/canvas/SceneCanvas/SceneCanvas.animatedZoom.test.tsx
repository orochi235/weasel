/**
 * `viewport.animatedZoom` end to end.
 *
 * The keyboard cases live in the second describe and need the Mac platform
 * branch, so the navigator stub below runs before the dispatcher module loads
 * (`IS_MAC` is a module-level constant reading `navigator.platform ??
 * navigator.userAgent`, and jsdom's `platform` is the empty string — not
 * nullish — so the whole suite otherwise runs as non-Mac).
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';

vi.hoisted(() => {
  Object.defineProperty(globalThis.navigator, 'platform', {
    value: 'MacIntel',
    configurable: true,
  });
  Object.defineProperty(globalThis.navigator, 'userAgent', {
    value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36',
    configurable: true,
  });
});

import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { Profiler, useState } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import type { Animator } from '@weasel-js/animator';
import { SceneCanvas } from './SceneCanvas';
import type { SceneCanvasApi } from '../extension/canvasExtension';
import { createScene } from 'core/scene/scene';
import type { Scene } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import { viewPreset } from 'canvas/SceneCanvas/presets';

type D = { kind: 'rect' };
type L = 'main';
type P = { x: number; y: number; width: number; height: number };

beforeAll(() => {
  const recorder = createGLRecorder();
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
  // jsdom lays nothing out, so `hostSize` would measure 0x0 and `keyAnchor`
  // would fall back to the top-left origin — where a zoom is a fixed point on
  // both axes and every anchoring bug looks correct.
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientWidth', { value: 400, configurable: true });
  Object.defineProperty(HTMLCanvasElement.prototype, 'clientHeight', { value: 200, configurable: true });
});

// The camera's frame clock and its `performance.now()` seed share one virtual
// clock, so a glide finishes in a known number of frames however loaded the
// machine is. Timers stay real: nothing here waits on one.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function makeScene(): Scene<D, L, P> {
  const s = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
  s.batch('seed', () => {
    s.add({ kind: 'mark', data: { kind: 'rect' }, layer: 'main' as L, pose: { x: 0, y: 0, width: 10, height: 10 } as P });
  });
  return s;
}

// Hoisted: an inline literal is a fresh identity every render and would fire
// repaints (and re-registrations) on its own.
const ANIMATED = { animatedZoom: { ms: 40 } } as const;

const FRAME_MS = 16;
const frame = () => vi.advanceTimersByTimeAsync(FRAME_MS).then(() => undefined);
/** Runs frames until `done` holds, failing after `max` — a bound in frames, not
 *  wall-clock time, so it measures the glide rather than the machine. */
const settle = async (done: () => boolean, max = 200) => {
  for (let i = 0; i < max && !done(); i++) await act(async () => { await frame(); });
  expect(done()).toBe(true);
};

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

describe('SceneCanvas camera handle', () => {
  it('animateView glides to the target rather than arriving at once', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} />);
    await act(async () => { await frame(); });

    const target: View = { x: 100, y: 0, scale: { x: 4, y: 4 } };
    act(() => { ref.current!.animateView(target, { ms: 40 }); });

    // Nothing has ticked yet: a jump would already be at the target.
    expect(ref.current!.getView()).toEqual(HOME);
    expect(ref.current!.isViewAnimating()).toBe(true);

    await settle(() => !ref.current!.isViewAnimating());
    expect(ref.current!.getView().scale.x).toBeCloseTo(4, 6);
    expect(ref.current!.getView().x).toBeCloseTo(100, 6);
  });

  it('a setView during the glide cancels it and wins', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.animateView({ x: 500, y: 500, scale: { x: 8, y: 8 } }, { ms: 400 }); });
    await act(async () => { await frame(); await frame(); });

    const panned: View = { x: 7, y: 9, scale: { x: 1, y: 1 } };
    act(() => { ref.current!.setView(panned); });
    expect(ref.current!.isViewAnimating()).toBe(false);

    await act(async () => { await frame(); await frame(); });
    expect(ref.current!.getView()).toEqual(panned);
  });

  it('stopViewAnimation leaves the camera where it is', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.animateView({ x: 1000, y: 0, scale: { x: 1, y: 1 } }, { ms: 1000 }); });
    await act(async () => { await frame(); await frame(); });
    act(() => { ref.current!.stopViewAnimation(); });
    const held = ref.current!.getView();

    await act(async () => { await frame(); await frame(); });
    expect(ref.current!.getView()).toEqual(held);
    expect(held.x).not.toBe(1000);
  });

  it('glides without committing the canvas', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    let commits = 0;
    render(
      <Profiler id="canvas" onRender={() => { commits++; }}>
        <SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={ANIMATED} />
      </Profiler>,
    );
    await act(async () => { await frame(); });

    const before = commits;
    act(() => { ref.current!.animateView({ x: 60, y: 0, scale: { x: 2, y: 2 } }, { ms: 40 }); });
    await settle(() => !ref.current!.isViewAnimating());

    expect(commits).toBe(before);
    expect(ref.current!.getView().x).toBeCloseTo(60, 6);
  });

  it('survives the consumer animator being cancelled wholesale', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    const out = { current: null as Animator | null };
    const scene = makeScene();
    function Harness() {
      const animator = useAnimator();
      out.current = animator;
      return <SceneCanvas<D, L, P> ref={ref} scene={scene} width={400} height={200} animator={animator} />;
    }
    render(<Harness />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.animateView({ x: 60, y: 0, scale: { x: 2, y: 2 } }, { ms: 40 }); });
    await act(async () => { await frame(); });
    // The consumer's scene animator is not the camera's: clearing theirs must
    // not strand a zoom half-finished.
    act(() => { out.current!.cancelAll(); });

    await settle(() => !ref.current!.isViewAnimating());
    expect(ref.current!.getView().x).toBeCloseTo(60, 6);
    expect(ref.current!.getView().scale.x).toBeCloseTo(2, 6);
  });
});

/** A consumer that owns the view in state — the controlled contract, where
 *  every write leaves through `onViewChange` and comes back as a prop. */
function Controlled(
  { apiRef, seen }: { apiRef: { current: SceneCanvasApi | null }; seen?: (v: View) => void },
) {
  const [view, setView] = useState<View>(HOME);
  const [scene] = useState(makeScene);
  return (
    <SceneCanvas<D, L, P>
      ref={apiRef}
      scene={scene}
      width={400}
      height={200}
      view={view}
      onViewChange={(v) => { seen?.(v); setView(v); }}
    />
  );
}

describe('SceneCanvas camera handle on a controlled canvas', () => {
  it('glides the controlled view through onViewChange', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<Controlled apiRef={ref} />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.animateView({ x: 400, y: 0, scale: { x: 4, y: 4 } }, { ms: 40 }); });
    expect(ref.current!.isViewAnimating()).toBe(true);

    await settle(() => !ref.current!.isViewAnimating());
    expect(ref.current!.getView().x).toBeCloseTo(400, 6);
    expect(ref.current!.getView().scale.x).toBeCloseTo(4, 6);
  });

  it('a view write during the glide cancels it and wins', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<Controlled apiRef={ref} />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.animateView({ x: 400, y: 0, scale: { x: 4, y: 4 } }, { ms: 400 }); });
    await act(async () => { await frame(); await frame(); });

    const panned: View = { x: -50, y: 0, scale: { x: 1, y: 1 } };
    act(() => { ref.current!.setView(panned); });
    expect(ref.current!.isViewAnimating()).toBe(false);

    await act(async () => { await frame(); await frame(); await frame(); });
    expect(ref.current!.getView()).toEqual(panned);
  });
});

const fireKey = (key: string, opts: { metaKey?: boolean } = {}) => {
  window.dispatchEvent(new KeyboardEvent('keydown', {
    bubbles: true, cancelable: true, key, metaKey: opts.metaKey ?? false,
  }));
};

const PLAIN = {} as const;

const fireWheel = (el: HTMLElement, opts: { ctrlKey?: boolean; metaKey?: boolean }) => {
  el.dispatchEvent(new WheelEvent('wheel', {
    bubbles: true, cancelable: true, deltaY: -100,
    ctrlKey: opts.ctrlKey ?? false, metaKey: opts.metaKey ?? false,
  }));
};

describe('wheel zoom on the mac platform branch', () => {
  it('zooms on Cmd+wheel and on the ctrl+wheel a trackpad pinch arrives as', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={PLAIN} />);
    await act(async () => { await frame(); });
    const el = ref.current!.element!;

    // A trackpad pinch is ctrl+wheel, and `mod` resolves to metaKey on this
    // branch — so the two need separate bindings to both land here.
    const before = ref.current!.getView();
    act(() => { fireWheel(el, { ctrlKey: true }); });
    const afterPinch = ref.current!.getView();
    expect(afterPinch.scale.x).toBeCloseTo(before.scale.x * 1.1);

    act(() => { fireWheel(el, { metaKey: true }); });
    expect(ref.current!.getView().scale.x).toBeCloseTo(afterPinch.scale.x * 1.1);
  });
});

describe('viewport.animatedZoom at the keyboard (mac branch)', () => {
  it('Cmd+= jumps when animatedZoom is off', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={PLAIN} />);
    await act(async () => { await frame(); });

    act(() => { fireKey('=', { metaKey: true }); });
    expect(ref.current!.getView().scale.x).toBeCloseTo(1.25, 10);
  });

  it('Cmd+= glides when animatedZoom is on, and lands on the same scale', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={ANIMATED} />);
    await act(async () => { await frame(); });

    act(() => { fireKey('=', { metaKey: true }); });
    // The defining difference: unanimated, this is already 1.25.
    expect(ref.current!.getView().scale.x).toBe(1);
    expect(ref.current!.isViewAnimating()).toBe(true);

    await settle(() => !ref.current!.isViewAnimating());
    expect(ref.current!.getView().scale.x).toBeCloseTo(1.25, 6);
  });

  it('carries a custom interpolator and onDone from the prop to the tween', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    const onDone = vi.fn();
    const interpolator = vi.fn((from: View, to: View) => (t: number): View => ({
      x: from.x + (to.x - from.x) * t,
      y: from.y + (to.y - from.y) * t,
      scale: {
        x: from.scale.x + (to.scale.x - from.scale.x) * t,
        y: from.scale.y + (to.scale.y - from.scale.y) * t,
      },
    }));
    const viewport = { animatedZoom: { ms: 40, interpolator, onDone } };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={viewport} />);
    await act(async () => { await frame(); });

    act(() => { fireKey('=', { metaKey: true }); });
    expect(interpolator).toHaveBeenCalledOnce();

    await settle(() => onDone.mock.calls.length > 0);
    expect(onDone).toHaveBeenCalledOnce();
    expect(ref.current!.getView().scale.x).toBeCloseTo(1.25, 6);
  });

  it('calls the onDone of the latest render, whose other fields did not change', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    const first = vi.fn();
    const second = vi.fn();
    const scene = makeScene();
    const { rerender } = render(
      <SceneCanvas<D, L, P> ref={ref} scene={scene} width={400} height={200} features={[viewPreset]} viewport={{ animatedZoom: { ms: 40, onDone: first } }} />,
    );
    await act(async () => { await frame(); });
    rerender(<SceneCanvas<D, L, P> ref={ref} scene={scene} width={400} height={200} features={[viewPreset]} viewport={{ animatedZoom: { ms: 40, onDone: second } }} />);
    await act(async () => { await frame(); });

    act(() => { fireKey('=', { metaKey: true }); });
    await settle(() => !ref.current!.isViewAnimating());
    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
  });

  it('three fast presses compound to 1.25 cubed', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={ANIMATED} />);
    await act(async () => { await frame(); });

    act(() => { fireKey('=', { metaKey: true }); fireKey('=', { metaKey: true }); fireKey('=', { metaKey: true }); });
    await settle(() => !ref.current!.isViewAnimating());

    expect(ref.current!.getView().scale.x).toBeCloseTo(Math.pow(1.25, 3), 6);
  });

  it('Cmd+0 glides back to identity', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={ANIMATED} />);
    await act(async () => { await frame(); });

    act(() => { ref.current!.setView({ x: 40, y: 40, scale: { x: 3, y: 3 } }); });
    act(() => { fireKey('0', { metaKey: true }); });
    expect(ref.current!.getView().scale.x).toBe(3);

    await settle(() => !ref.current!.isViewAnimating());
    const home = ref.current!.getView();
    expect(home.x).toBeCloseTo(0, 6);
    expect(home.y).toBeCloseTo(0, 6);
    expect(home.scale.x).toBeCloseTo(1, 6);
    expect(home.scale.y).toBeCloseTo(1, 6);
  });

  it('keeps the host center under the same world point for the whole glide', async () => {
    const ref = { current: null as SceneCanvasApi | null };
    render(<SceneCanvas<D, L, P> ref={ref} scene={makeScene()} width={400} height={200} features={[viewPreset]} viewport={ANIMATED} />);
    await act(async () => { await frame(); });

    // The host center, from the clientWidth/clientHeight stubbed in `beforeAll`.
    // The origin would not do: a zoom anchored there leaves x and y untouched,
    // so this assertion would hold even against a linear translation lerp.
    const anchor = { x: 200, y: 100 };
    const worldAt = (v: View) => ({ x: anchor.x / v.scale.x + v.x, y: anchor.y / v.scale.y + v.y });
    const before = worldAt(ref.current!.getView());

    act(() => { fireKey('=', { metaKey: true }); });
    const samples: View[] = [];
    const stop = ref.current!.subscribeView((v) => { samples.push(v); });
    await settle(() => !ref.current!.isViewAnimating());
    stop();

    expect(samples.length).toBeGreaterThanOrEqual(1);
    for (const s of samples) {
      expect(worldAt(s).x).toBeCloseTo(before.x, 8);
      expect(worldAt(s).y).toBeCloseTo(before.y, 8);
    }
  });
});
