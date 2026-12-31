/**
 * Hold O and turn the wheel: the scrub tool engages at hotkey scope, so the
 * wheel reaches its nudge action and not the viewport's pan/zoom bindings.
 */
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { paintAlpha, solid, type Fill, type Stroke } from '@weasel-js/paint';
import { SceneCanvas, asNodeId, useScene, type Tool } from '@weasel-js/core';
import { ActionsProvider } from '@weasel-js/routing/react';
import type { View } from '@weasel-js/geom';
import { WHEEL_BURST_MS, WHEEL_STEP_PX, toolGaps } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import { OPACITY_SCRUB_NUDGE, useOpacityScrubTool } from './useOpacityScrubTool';
import { useSelection } from '../../selection/useSelection';
import * as presets from '../../presets';

type D = { fill?: Fill | null; stroke?: Stroke | null; text?: string };
type L = 'main';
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
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const ID = asNodeId('a');
const B = asNodeId('b');

function setup({ selected = true, data = { fill: { paint: solid('#ff0000') } } as D, other = undefined as D | undefined, locked = false, kids = [] as D[] } = {}) {
  const onViewChange = vi.fn();
  let api!: {
    scene: ReturnType<typeof useScene<D, L, P>>;
    percent: number | null;
    tool: Tool;
  };
  function Harness() {
    const scene = useScene<D, L, P>({
      systemLayers: [{ id: 'main' }],
      initial: [{
        id: ID, kind: 'mark', layer: 'main',
        pose: { x: 0, y: 0, width: 50, height: 50 },
        data,
      }, ...(other ? [{
        id: B, kind: 'mark' as const, layer: 'main' as const,
        pose: { x: 60, y: 0, width: 50, height: 50 },
        data: other,
      }] : []), ...kids.map((kid, i) => ({
        id: asNodeId(`kid${i}`), parent: ID, kind: 'mark' as const, layer: 'main' as const,
        pose: { x: 0, y: 60 * i, width: 50, height: 50 },
        data: kid,
      }))],
    });
    const selection = useSelection({ mode: 'multiple', scene, initial: selected ? (other ? [ID, B] : [ID]) : [] });
    const { tool, percent } = useOpacityScrubTool({ scene: scene as never, selection });
    api = { scene, percent, tool };
    return (
      <ActionsProvider>
      <SceneCanvas features={[presets.draw]}
        scene={scene}
        selection={selection}
        width={200} height={200}
        layers={{}}
        view={HOME}
        onViewChange={onViewChange}
        tools={{ opacityScrub: tool }}
      />
      </ActionsProvider>
    );
  }
  const { container } = render(<Harness />);
  if (locked) act(() => { api.scene.setLocked(ID, true); });
  const canvas = container.querySelector('canvas')!;
  // Each turn is its own notch unless `burst` says it follows the last at once, as a trackpad's stream does.
  const wheel = (init: WheelEventInit = {}, { burst = false } = {}) => act(() => {
    if (!burst) vi.setSystemTime(Date.now() + WHEEL_BURST_MS + 1);
    canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 10, bubbles: true, cancelable: true, ...init }));
  });
  const key = (type: 'keydown' | 'keyup') => act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { key: 'o', code: 'KeyO' }));
  });
  const alpha = (id = ID) => {
    const fill = (api.scene.get(id)!.data as D).fill;
    return Math.round(paintAlpha(fill!.paint) * 100);
  };
  return { onViewChange, wheel, key, alpha, api: () => api };
}

describe('opacity scrub', () => {
  it('is a complete held tool, off palettes', () => {
    const t = setup();
    expect(toolGaps(t.api().tool)).toEqual([]);
  });

  it('scrubs the selection while O is held, without moving the view', () => {
    const t = setup();
    t.key('keydown');
    expect(t.api().percent).toBe(100);
    t.wheel();
    t.wheel();
    expect(t.alpha()).toBe(90);
    expect(t.api().percent).toBe(90);
    t.wheel({ shiftKey: true });
    expect(t.alpha()).toBe(89);
    expect(t.onViewChange).not.toHaveBeenCalled();
  });

  it("steps a trackpad's stream of small turns once per WHEEL_STEP_PX of travel, not once per event", () => {
    const t = setup();
    t.key('keydown');
    t.wheel({ deltaY: 2 });
    for (let travelled = 0; travelled < WHEEL_STEP_PX; travelled += 2) t.wheel({ deltaY: 2 }, { burst: true });
    expect(t.alpha()).toBe(90);
  });

  it('steps once for each notch of a wheel that counts in lines, however close together', () => {
    const t = setup();
    t.key('keydown');
    for (let i = 0; i < 4; i++) t.wheel({ deltaY: 3, deltaMode: WheelEvent.DOM_DELTA_LINE }, { burst: true });
    expect(t.alpha()).toBe(80);
  });

  it('steps finer on a Shift turn the browser sends as a horizontal scroll', () => {
    const t = setup();
    t.key('keydown');
    t.wheel({ shiftKey: true, deltaX: 10, deltaY: 0 });
    expect(t.alpha()).toBe(99);
  });

  it('commits the session as one undo entry on release, and the wheel pans again', () => {
    const t = setup();
    const before = t.api().scene.historyIndex();
    t.key('keydown');
    t.wheel();
    t.wheel();
    t.key('keyup');
    expect(t.api().percent).toBe(null);
    expect(t.api().scene.historyIndex()).toBe(before + 1);

    t.wheel();
    expect(t.onViewChange).toHaveBeenCalled();
    expect(t.alpha()).toBe(90);

    act(() => t.api().scene.undo());
    expect(t.alpha()).toBe(100);
  });

  it('commits when the window loses focus mid-hold', () => {
    const t = setup();
    const before = t.api().scene.historyIndex();
    t.key('keydown');
    t.wheel();
    act(() => { window.dispatchEvent(new Event('blur')); });
    expect(t.api().percent).toBe(null);
    expect(t.api().scene.historyIndex()).toBe(before + 1);
  });

  it('opens no session over text with no fill, which paints no glyphs', () => {
    const t = setup({ data: { text: 'hi' } });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
    t.wheel();
    expect(t.api().scene.get(ID)!.data).toEqual({ text: 'hi' });
  });

  it('leaves a locked node alone', () => {
    const t = setup({ locked: true });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
    t.wheel();
    expect(t.alpha()).toBe(100);
  });

  it('opens no session over a fill that carries no paint', () => {
    const t = setup({ data: { fill: {} } });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
  });

  it('scrubs the painted nodes inside a selected group together', () => {
    const t = setup({ data: {}, kids: [{ fill: { paint: solid('#ff0000') } }, { fill: { paint: solid('#ff00004d') } }] });
    t.key('keydown');
    expect(t.api().percent).toBe(100);
    t.wheel();
    t.wheel();
    expect(t.alpha(asNodeId('kid0'))).toBe(90);
    expect(t.alpha(asNodeId('kid1'))).toBe(27);
    expect(t.onViewChange).not.toHaveBeenCalled();
  });

  it('leaves a hidden node inside a selected group out of the readout and the scrub', () => {
    const t = setup({ data: {}, kids: [{ fill: { paint: solid('#ff0000') } }, { fill: { paint: solid('#ff00004d') } }] });
    act(() => { t.api().scene.setHidden(asNodeId('kid0'), true); });
    t.key('keydown');
    expect(t.api().percent).toBe(30);
    t.wheel();
    expect(t.alpha(asNodeId('kid0'))).toBe(100);
    expect(t.alpha(asNodeId('kid1'))).toBe(25);
  });

  it('ends a hold whose scene the host replaces, leaving the new scene alone', () => {
    const make = (hex: string) => {
      const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
      scene.add({ id: ID, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { fill: { paint: solid(hex) } } });
      return scene;
    };
    const first = make('#ff0000');
    const second = make('#00ff00');
    const selection = { current: [ID as string] };
    const { result, rerender } = renderHook(({ scene }) => useOpacityScrubTool({ scene: scene as never, selection }), { initialProps: { scene: first } });
    const nudge = result.current.tool.actions?.find((a) => a.id === OPACITY_SCRUB_NUDGE);
    if (nudge?.invoker?.timing !== 'immediate') throw new Error('expected an immediate nudge');
    const run = nudge.invoker.run;
    act(() => { result.current.tool.onActivate?.(); });
    expect(result.current.percent).toBe(100);
    rerender({ scene: second });
    // Ended as the scene is replaced, not at the next turn.
    expect(result.current.percent).toBeNull();
    act(() => { run({} as never, { step: 0.5, deltaY: 100 }); });
    expect(paintAlpha((second.get(ID)!.data as D).fill!.paint)).toBe(1);
    expect(result.current.percent).toBeNull();
  });

  it('opens no session over a stroke that only carries markers', () => {
    const t = setup({ data: { stroke: { width: 2, markerEnd: 'arrow' } } as D });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
  });

  it('opens no session over a node with no paint to scale', () => {
    const t = setup({ data: {} });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
    t.wheel();
    expect(t.api().scene.get(ID)!.data).toEqual({});
  });

  it('opens no session with nothing selected, and leaves the wheel to the viewport', () => {
    const t = setup({ selected: false });
    t.key('keydown');
    expect(t.api().percent).toBe(null);
    t.wheel();
    expect(t.onViewChange).toHaveBeenCalled();
    expect(t.alpha()).toBe(100);
  });

  it('keeps an edit made between two wheel turns, and its place in the undo stack', () => {
    const t = setup();
    t.key('keydown');
    t.wheel();
    const scene = t.api().scene;
    act(() => scene.setPose(ID, { x: 7, y: 0, width: 50, height: 50 }));
    t.wheel();
    expect(scene.get(ID)!.pose.x).toBe(7);
    expect(t.alpha()).toBe(90);
    t.key('keyup');
    // Undo walks back through the second turn, the move, then the first turn.
    act(() => scene.undo());
    expect(t.alpha()).toBe(95);
    expect(scene.get(ID)!.pose.x).toBe(7);
    act(() => scene.undo());
    expect(scene.get(ID)!.pose.x).toBe(0);
    act(() => scene.undo());
    expect(t.alpha()).toBe(100);
  });

  it('still leaves one entry for a run of turns nothing interrupts', () => {
    const t = setup();
    t.key('keydown');
    t.wheel();
    t.wheel();
    t.wheel();
    t.key('keyup');
    expect(t.alpha()).toBe(85);
    act(() => t.api().scene.undo());
    expect(t.alpha()).toBe(100);
  });

  it('keeps an edit that lands where its last turn was in the undo stack', () => {
    const t = setup();
    const scene = t.api().scene;
    act(() => scene.setPose(ID, { x: 1, y: 0, width: 50, height: 50 }));
    t.key('keydown');
    t.wheel();
    act(() => { scene.undo(); scene.undo(); });
    act(() => scene.setPose(ID, { x: 2, y: 0, width: 50, height: 50 }));
    act(() => scene.setPose(ID, { x: 3, y: 0, width: 50, height: 50 }));
    t.wheel();
    expect(scene.get(ID)!.pose.x).toBe(3);
    t.key('keyup');
    act(() => scene.undo());
    expect(scene.get(ID)!.pose.x).toBe(3);
    act(() => scene.undo());
    expect(scene.get(ID)!.pose.x).toBe(2);
  });

  it('raises a selection whose paints are all transparent, as its readout says', () => {
    const t = setup({ data: { fill: { paint: solid('#ff000000') } } });
    t.key('keydown');
    expect(t.api().percent).toBe(0);
    t.wheel({ deltaY: -10 });
    t.wheel({ deltaY: -10 });
    expect(t.api().percent).toBe(10);
    expect(t.alpha()).toBe(10);
  });

  it('lowers every node of a mixed selection by the same proportion', () => {
    const t = setup({ other: { fill: { paint: solid('#ff00004d') } } }); // 0x4d ≈ 0.3
    t.key('keydown');
    expect(t.api().percent).toBe(100);
    t.wheel();
    t.wheel();
    expect(t.alpha()).toBe(90);
    expect(t.alpha(B)).toBe(27);
  });

  it('keeps a paint edit made between two wheel turns', () => {
    const t = setup();
    t.key('keydown');
    t.wheel();
    const scene = t.api().scene;
    act(() => scene.update(ID, { data: { fill: { paint: solid('#0000ff') } } }));
    t.wheel();
    const fill = (scene.get(ID)!.data as D).fill!;
    expect(fill.paint).toEqual({ color: '#0000ff', opacity: 0.95 });
    expect(t.api().percent).toBe(95);
  });

  it('drops a node hidden or locked mid-hold from the scrub and the readout, the rest going on at their scale', () => {
    const t = setup({ other: { fill: { paint: solid('#ff00004d') } } });
    t.key('keydown');
    t.wheel();
    expect(t.alpha()).toBe(95);
    act(() => { t.api().scene.setHidden(ID, true); });
    // B, the brightest left, reads what it draws at: 0.95 of its 0.3.
    expect(t.api().percent).toBe(29);
    t.wheel();
    expect(t.alpha()).toBe(95);
    expect(t.alpha(B)).toBe(24);
    act(() => { t.api().scene.setHidden(ID, false); t.api().scene.setLocked(B, true); });
    t.wheel();
    expect(t.alpha(B)).toBe(24);
    // Nothing the hold holds is left to paint, so it ends and the wheel goes back to the viewport.
    expect(t.api().percent).toBeNull();
    t.wheel();
    expect(t.onViewChange).toHaveBeenCalled();
  });

  it('never takes in a node added mid-hold, even after a repaint rebases the hold', () => {
    const t = setup({ data: {}, kids: [{ fill: { paint: solid('#ff0000') } }] });
    t.key('keydown');
    const scene = t.api().scene;
    act(() => {
      scene.add({ id: asNodeId('late'), parent: ID, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 5, height: 5 }, data: { fill: { paint: solid('#00ff00') } } });
      scene.update(asNodeId('kid0'), { data: { fill: { paint: solid('#0000ff') } } });
    });
    t.wheel();
    expect(t.alpha(asNodeId('kid0'))).toBe(95);
    expect(t.alpha(asNodeId('late'))).toBe(100);
  });

  it('ends a hold whose last paint is deleted, clearing the readout and freeing the wheel', () => {
    const t = setup();
    t.key('keydown');
    expect(t.api().percent).toBe(100);
    act(() => { t.api().scene.remove(ID); });
    expect(t.api().percent).toBeNull();
    t.wheel();
    expect(t.onViewChange).toHaveBeenCalled();
  });

  it('records nothing for a turn past full opacity', () => {
    const t = setup();
    const before = t.api().scene.historyIndex();
    t.key('keydown');
    t.wheel({ deltaY: -10 });
    t.wheel({ deltaY: -10 });
    t.key('keyup');
    expect(t.api().scene.historyIndex()).toBe(before);
    expect(t.alpha()).toBe(100);
  });
});

/** The hook alone over `scene`, its nudge run by hand. */
function hold(scene: ReturnType<typeof createScene<D, L, P>>, ids: string[]) {
  const selection = { current: ids };
  const hook = renderHook(() => useOpacityScrubTool({ scene: scene as never, selection }));
  const nudge = hook.result.current.tool.actions?.find((a) => a.id === OPACITY_SCRUB_NUDGE);
  if (nudge?.invoker?.timing !== 'immediate') throw new Error('expected an immediate nudge');
  const run = nudge.invoker.run;
  return {
    hook,
    press: () => act(() => { hook.result.current.tool.onActivate?.(); }),
    // Each turn a notch of its own.
    turn: (deltaY = 100) => act(() => { vi.setSystemTime(Date.now() + WHEEL_BURST_MS + 1); run({} as never, { step: 0.1, deltaY }); }),
    release: () => act(() => { hook.result.current.tool.onDeactivate?.(); }),
  };
}

describe('opacity scrub, the hook alone', () => {
  const at = (scene: ReturnType<typeof createScene<D, L, P>>, id: string) =>
    Math.round(paintAlpha((scene.get(asNodeId(id))!.data as D).fill!.paint) * 100);

  it('keeps two holds apart in the undo stack across a remount', () => {
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: ID, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { fill: { paint: solid('#ff0000') } } });
    const first = hold(scene, [ID]);
    first.press(); first.turn(); first.release();
    first.hook.unmount();
    const second = hold(scene, [ID]);
    second.press(); second.turn(); second.release();
    expect(at(scene, ID)).toBe(80);
    act(() => scene.undo());
    expect(at(scene, ID)).toBe(90);
  });

  it("scrubs a child's inherited fill on the child, leaving its container's alone, and undo puts back 'inherit'", () => {
    const scene = createScene<D, L, P>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: ID, kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { fill: { paint: solid('#ff0000') } } });
    scene.add({ id: B, parent: ID, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 50 }, data: { fill: 'inherit' as never } });
    const h = hold(scene, [B]);
    h.press();
    expect(h.hook.result.current.percent).toBe(100);
    h.turn();
    expect(at(scene, B)).toBe(90);
    expect(at(scene, ID)).toBe(100);
    h.turn();
    expect(at(scene, B)).toBe(80);
    h.release();
    act(() => scene.undo());
    expect((scene.get(B)!.data as D).fill).toBe('inherit');
  });
});
