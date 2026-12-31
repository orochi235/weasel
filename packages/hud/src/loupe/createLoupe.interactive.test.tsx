/**
 * An interactive loupe is a view on the canvas: a press inside the lens acts on
 * what the lens shows, in the lens's world units. A plain one keeps its
 * interior to itself. Every loupe aims through the HUD's own entry on the
 * canvas's dispatcher.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';
import { CanvasView, SceneCanvas, useScene } from '@weasel-js/core';
import type { RenderLayer, SceneCanvasApi } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { DrawCommand, GroupDrawCommand } from '@weasel-js/renderer';
import { useHud, useHudContribution } from '../react';
import type { Hud } from '../hud';
import { createLoupe, type LoupeHandle } from './createLoupe';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import * as presets from '@weasel-js/editing/presets';

type Pose = { x: number; y: number; width: number; height: number };
type Data = { kind: 'rect' };

/** jsdom's PointerEvent drops clientX from its init dict. */
function pointer(type: string, x: number, y: number, pointerType = 'mouse'): PointerEvent {
  const ev = new Event(type, { bubbles: type !== 'pointerleave' }) as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId: 1, button: 0, pointerType });
  return ev;
}

/**
 * Loupe bounds (24, 24, 220, 200) put its content rect at (30, 48, 208, 170).
 * Aimed at world (300, 300) on an identity canvas at 4×, the lens camera is
 * `{ x: 274, y: 278.75, scale: 4 }`. The node at world (280, 290, 10×10) then
 * shows at canvas (54..94, 93..133), and a press at canvas (64, 103) lands on
 * world (282.5, 292.5) — on `n` through the lens. On the canvas's own camera
 * the same press lands on `under`, which sits beneath the window.
 */
const BOUNDS = { x: 24, y: 24, width: 220, height: 200 };
const AIM = { x: 300, y: 300 };
const PRESS = { x: 64, y: 103 };

interface Mounted {
  canvas: HTMLCanvasElement;
  api: SceneCanvasApi;
  hud: Hud;
  selection: () => readonly NodeId[];
  pose: (id?: string) => Pose;
}

/**
 * A panel over canvas (250..400, 250..400) looking at world (1000, 1000) at
 * 2×. The aim, canvas (300, 300), is panel-local (50, 50): world (1025, 1025).
 * Through the panel the lens magnifies 2 × 4 = 8×, so its camera is
 * `{ x: 1012, y: 1014.375, scale: 8 }`, and the press lands on world
 * (1016.25, 1021.25) — on `p`.
 */
const PANEL = { x: 250, y: 250, width: 150, height: 150 };
const PANEL_VIEW = { x: 1000, y: 1000, scale: { x: 2, y: 2 } };

async function mount(opts: {
  panel?: boolean; panelHides?: boolean;
  panelLayers?: (stack: readonly RenderLayer<unknown>[]) => readonly RenderLayer<unknown>[];
  slots?: Record<string, { layer: RenderLayer<unknown> }>;
} = {}): Promise<Mounted> {
  let hud!: Hud;
  let scene!: ReturnType<typeof useScene<Data, string, Pose>>;
  const ref = React.createRef<SceneCanvasApi>();
  function Harness() {
    hud = useHud(ref);
    const contribution = useHudContribution();
    scene = useScene<Data, string, Pose>({
      systemLayers: [{ id: 'default' }],
      initial: [
        {
          id: 'n' as never, kind: 'mark', layer: 'default',
          pose: { x: 280, y: 290, width: 10, height: 10 }, data: { kind: 'rect' },
        },
        {
          id: 'under' as never, kind: 'mark', layer: 'default',
          pose: { x: 54, y: 93, width: 20, height: 20 }, data: { kind: 'rect' },
        },
        {
          id: 'p' as never, kind: 'mark', layer: 'default',
          pose: { x: 1015, y: 1020, width: 4, height: 4 }, data: { kind: 'rect' },
        },
      ],
    });
    return (
      <SceneCanvas features={[presets.draw]} ref={ref} scene={scene} layers={opts.slots ?? {}} width={400} height={400} ambient={[contribution]}>
        {opts.panel ? (
          <CanvasView id="panel" bounds={PANEL} defaultView={PANEL_VIEW}
            {...(opts.panelHides ? { layerVisibility: { 'scene:default': false } } : {})}
            {...(opts.panelLayers ? { layers: opts.panelLayers } : {})} />
        ) : null}
      </SceneCanvas>
    );
  }
  const r = render(<Harness />);
  await act(async () => {});
  return {
    canvas: r.container.querySelector('canvas')!,
    api: ref.current!,
    hud,
    selection: () => scene.getSelection(),
    pose: (id = 'n') => scene.nodes.get(id as NodeId)!.pose,
  };
}

type Kind = 'interactive' | 'view' | 'picture';

async function openLoupe(
  m: Mounted, kind: Kind, shape: 'rect' | 'round' = 'rect', source?: RenderLayer<unknown>[],
): Promise<LoupeHandle> {
  let loupe!: LoupeHandle;
  await act(async () => {
    loupe = createLoupe({
      hud: m.hud,
      canvas: m.canvas,
      requestRedraw: () => m.api.requestRedraw(),
      shape,
      bounds: BOUNDS,
      factor: 4,
      ...(kind === 'picture' ? { source: [] } : { views: m.api, interactive: kind === 'interactive', ...(source ? { source } : {}) }),
    });
    loupe.aimAt(AIM);
  });
  return loupe;
}

async function press(el: Element, steps: Array<[string, number, number]>, pointerType = 'mouse') {
  await act(async () => {
    for (const [type, x, y] of steps) el.dispatchEvent(pointer(type, x, y, pointerType));
  });
}

/** A tap by a finger, which leaves the canvas as it lifts, and the task after it. */
async function tap(el: Element, x: number, y: number) {
  await press(el, [['pointerdown', x, y], ['pointerup', x, y], ['pointerleave', x, y]], 'touch');
  await act(async () => { await new Promise((r) => { setTimeout(r, 0); }); });
}

beforeEach(() => {
  _resetFontRegistryForTests();
  global.fetch = vi.fn(async () => new Response('{"common":{"lineHeight":1},"info":{"face":"x","size":1},"chars":[],"kernings":[]}')) as never;
  global.createImageBitmap = vi.fn(async () => ({ close() {} } as ImageBitmap));
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

describe('an interactive loupe', () => {
  it('selects the node the lens shows under the pointer', async () => {
    const m = await mount();
    await openLoupe(m, 'interactive');
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual(['n']);
  });

  it('drags the node by the pointer travel over the lens factor', async () => {
    const m = await mount();
    await openLoupe(m, 'interactive');
    await press(m.canvas, [
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', PRESS.x + 20, PRESS.y],
      ['pointermove', PRESS.x + 40, PRESS.y],
      ['pointerup', PRESS.x + 40, PRESS.y],
    ]);
    expect(m.pose()).toMatchObject({ x: 290, y: 290 });
    // The window stayed put: the interior is not its move handle.
    expect(m.hud.widgets()[0]!.bounds).toMatchObject({ x: BOUNDS.x, y: BOUNDS.y });
  });

  it('holds its aim for a drag that leaves the lens', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'interactive');
    await press(m.canvas, [
      ['pointermove', PRESS.x, PRESS.y],
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', 360, PRESS.y],
    ]);
    expect(loupe.aim).toEqual(AIM);
    await press(m.canvas, [['pointerup', 360, PRESS.y]]);
    // Released, the next move aims again.
    await press(m.canvas, [['pointermove', 350, 320]]);
    expect(loupe.aim).toEqual({ x: 350, y: 320 });
  });

  it('follows a drag that began off the lens', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'interactive');
    await press(m.canvas, [
      ['pointermove', 300, 380],
      ['pointerdown', 300, 380],
      ['pointermove', 340, 380],
    ]);
    expect(loupe.aim).toEqual({ x: 340, y: 380 });
    await press(m.canvas, [['pointerup', 340, 380]]);
  });

  it('judges a second drag by where it was pressed, with no move since the first let go there', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'interactive');
    await press(m.canvas, [
      ['pointermove', PRESS.x, PRESS.y],
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', 300, 380],
      ['pointerup', 300, 380],
      ['pointerdown', 300, 380],
      ['pointermove', 340, 380],
    ]);
    expect(loupe.aim).toEqual({ x: 340, y: 380 });
    await press(m.canvas, [['pointerup', 340, 380]]);
  });

  it('holds its aim for a touch pressed inside the lens whose first move is outside it', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'interactive');
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointermove', 360, PRESS.y]], 'touch');
    expect(loupe.aim).toEqual(AIM);
    await press(m.canvas, [['pointerup', 360, PRESS.y]], 'touch');
  });

  it('leaves a HUD window stacked over the lens reachable', async () => {
    const m = await mount();
    await openLoupe(m, 'interactive');
    let top!: ReturnType<Hud['window']>;
    await act(async () => { top = m.hud.window({ id: 'top', x: 40, y: 90, width: 60, height: 60, title: 'Top' }); });
    // (64, 103) is on `top`'s titlebar: dragging it moves the window.
    await press(m.canvas, [
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', PRESS.x + 20, PRESS.y],
      ['pointermove', PRESS.x + 40, PRESS.y],
      ['pointerup', PRESS.x + 40, PRESS.y],
    ]);
    expect(top.bounds.x).toBe(80);
    expect(m.pose()).toMatchObject({ x: 280, y: 290 });
    expect(m.selection()).toEqual([]);
  });

  it('stops routing once disposed', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'interactive');
    await act(async () => { loupe.dispose(); });
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual(['under']);
  });
});

describe('a round interactive loupe', () => {
  // `under`, at (54..74, 93..113) on the canvas, is what stands in a corner of the lens.
  const openRound = async (m: Mounted, x: number, y: number) => {
    const loupe = await openLoupe(m, 'interactive', 'round');
    await act(async () => { loupe.window.setBounds({ x, y, width: 200, height: 200 }); });
    return loupe;
  };

  it('leaves the corners of its box to the canvas', async () => {
    const m = await mount();
    const loupe = await openRound(m, 40, 80);
    const { x, y } = loupe.window.contentRect;
    expect(x < PRESS.x && y < PRESS.y).toBe(true);
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual(['under']);
  });

  it('takes a press inside the circle, and keeps a drag begun there across a corner', async () => {
    const m = await mount();
    const loupe = await openRound(m, 40, 80);
    const { x, y, width, height } = loupe.window.contentRect;
    // The lens shows its aim, (300, 300), at its center; aimed at `n`'s middle, a press there takes `n`.
    await act(async () => { loupe.aimAt({ x: 285, y: 295 }); });
    const center = { x: x + width / 2, y: y + height / 2 };
    await press(m.canvas, [
      ['pointerdown', center.x, center.y],
      ['pointermove', center.x - 20, center.y - 20],
      ['pointermove', x + 6, y + 6],
      ['pointerup', x + 6, y + 6],
    ]);
    expect(m.selection()).toEqual(['n']);
    const travel = (width / 2 - 6) / 4;
    expect(m.pose().x).toBeCloseTo(280 - travel);
    expect(m.pose().y).toBeCloseTo(290 - travel);
  });
});

describe('a loupe aimed over a view', () => {
  it('selects what the view shows, magnified', async () => {
    const m = await mount({ panel: true });
    await openLoupe(m, 'interactive');
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual(['p']);
  });

  it('drags in the view’s world over the lens factor: 40px at 8× is 5', async () => {
    const m = await mount({ panel: true });
    await openLoupe(m, 'interactive');
    await press(m.canvas, [
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', PRESS.x + 20, PRESS.y],
      ['pointermove', PRESS.x + 40, PRESS.y],
      ['pointerup', PRESS.x + 40, PRESS.y],
    ]);
    expect(m.pose('p')).toMatchObject({ x: 1020, y: 1020 });
  });

  it('passes over a layer the view hides, as the view does', async () => {
    const m = await mount({ panel: true, panelHides: true });
    await openLoupe(m, 'interactive');
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual([]);
  });
});

describe('a loupe over a view, narrowed to a source', () => {
  type Stack = readonly RenderLayer<unknown>[];
  /** A panel painting what `shows` keeps of the canvas's stack, under a lens whose source is that whole stack and a
   *  layer of its own. */
  const open = async (shows: (l: RenderLayer<unknown>) => boolean) => {
    const drawn: string[] = [];
    const layer = (id: string): RenderLayer<unknown> => ({ id, label: id, space: 'world', draw: () => { drawn.push(id); return []; } });
    let stack: Stack = [];
    const m = await mount({
      panel: true, slots: { a: { layer: layer('a') }, b: { layer: layer('b') } },
      panelLayers: (s) => { stack = s; return s.filter(shows); },
    });
    await press(m.canvas, [['pointermove', 300, 300]]);
    const loupe = await openLoupe(m, 'interactive', 'rect', [layer('own'), ...[...stack].reverse()]);
    return { m, loupe, drawn };
  };

  it('paints the source layers the view paints, in its order, and no other', async () => {
    const { loupe, drawn } = await open((l) => l.id !== 'b');
    drawn.length = 0;
    loupe.window.content!({
      data: {}, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, dims: { width: 400, height: 400, dpr: 1 },
      rect: loupe.window.contentRect, defaultFont: 'D', color: () => '#000000', tokens: { '--wzl-surface': '#ffffff' } as never,
    });
    expect(drawn).toEqual(['a']);
  });

  it('picks from no source layer the view hides', async () => {
    const steps: Array<[string, number, number]> = [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]];
    const all = await open(() => true);
    await press(all.m.canvas, steps);
    expect(all.m.selection()).toEqual(['p']);
    const some = await open((l) => l.id !== 'scene:default');
    await press(some.m.canvas, steps);
    expect(some.m.selection()).toEqual([]);
  });
});

describe('a loupe’s aim', () => {
  it('follows a real pointer move with only the HUD’s entry installed', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    await press(m.canvas, [['pointermove', 350, 320]]);
    expect(loupe.aim).toEqual({ x: 350, y: 320 });
  });

  it('follows a drag across a plain lens: only an interactive one holds', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'view');
    await press(m.canvas, [
      ['pointermove', PRESS.x, PRESS.y],
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', 360, PRESS.y],
    ]);
    expect(loupe.aim).toEqual({ x: 360, y: PRESS.y });
    await press(m.canvas, [['pointerup', 360, PRESS.y]]);
  });

  it('stays where it was while the pointer is over the window', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    await press(m.canvas, [['pointermove', PRESS.x, PRESS.y]]);
    expect(loupe.aim).toEqual(AIM);
  });

  it('does not move once the loupe is disposed', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    await act(async () => { loupe.dispose(); });
    await press(m.canvas, [['pointermove', 350, 320]]);
    expect(loupe.aim).toEqual(AIM);
  });
});

describe('a loupe’s ring under a finger', () => {
  it('shows at the first touch near it, which goes to the canvas, and takes the next', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    // Its pin docks 14 px off the window's corner, at (285, 295): on `n`.
    await act(async () => { loupe.window.setBounds({ x: 171, y: 181, width: 100, height: 100 }); });
    const ring = m.hud.widgets().filter((w) => w !== loupe.window);
    await tap(m.canvas, 285, 295);
    expect(m.selection()).toEqual(['n']);
    expect(loupe.aimMode).toBe('follow');
    expect(ring.every((w) => !w.hidden)).toBe(true);
    await tap(m.canvas, 285, 295);
    expect(loupe.aimMode).toBe('pinned');
    // Pressed near the ring and dragged away.
    await press(m.canvas, [['pointerdown', 271, 311], ['pointermove', 390, 390], ['pointerup', 390, 390], ['pointerleave', 390, 390]], 'touch');
    expect(ring.every((w) => !w.hidden)).toBe(true);
    await tap(m.canvas, 390, 390);
    expect(ring.every((w) => w.hidden)).toBe(true);
  });

  it('hides once a mouse leaves', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    const ring = m.hud.widgets().filter((w) => w !== loupe.window);
    await press(m.canvas, [['pointermove', PRESS.x, PRESS.y]]);
    expect(ring.every((w) => !w.hidden)).toBe(true);
    await press(m.canvas, [['pointerleave', PRESS.x, PRESS.y]]);
    expect(ring.every((w) => w.hidden)).toBe(true);
  });
});

describe('a loupe that paints through a view but takes no input', () => {
  it('keeps a press inside the lens off the scene and inside the window', async () => {
    const m = await mount();
    await openLoupe(m, 'view');
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual([]);
  });

  it('paints the canvas stack through the lens camera', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'view');
    const rect = loupe.window.contentRect;
    const drawn = loupe.window.content!({
      data: {}, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, dims: { width: 400, height: 400, dpr: 1 },
      rect, defaultFont: 'D', color: () => '#000000', tokens: { '--wzl-surface': '#ffffff' } as never,
    });
    // Nothing is read under the aim yet, so the picture comes inside its see-through group.
    expect(drawn).toMatchObject([{ kind: 'group', alpha: 0.35 }]);
    const cmds = (drawn[0] as GroupDrawCommand).children;
    // The backdrop, then the view's clipped group.
    expect(cmds.map((c) => c.kind)).toEqual(['path', 'group']);
    expect(cmds[1]).toMatchObject({ clip: { width: rect.width, height: rect.height } });
    const scales: number[] = [];
    const walk = (list: readonly DrawCommand[]) => {
      for (const c of list) {
        if (c.kind !== 'group') continue;
        if (c.transform) scales.push(c.transform[0]!);
        walk(c.children);
      }
    };
    walk((cmds[1] as GroupDrawCommand).children);
    expect(scales).toContain(4);
  });
});

describe('a plain loupe', () => {
  it('keeps a press inside the lens off the scene', async () => {
    const m = await mount();
    await openLoupe(m, 'picture');
    // A leak to the canvas would select `under`.
    await press(m.canvas, [['pointerdown', PRESS.x, PRESS.y], ['pointerup', PRESS.x, PRESS.y]]);
    expect(m.selection()).toEqual([]);
  });

  it('leaves a titled window\u2019s interior inert, as before', async () => {
    const m = await mount();
    const loupe = await openLoupe(m, 'picture');
    await press(m.canvas, [
      ['pointerdown', PRESS.x, PRESS.y],
      ['pointermove', PRESS.x + 20, PRESS.y],
      ['pointermove', PRESS.x + 40, PRESS.y],
      ['pointerup', PRESS.x + 40, PRESS.y],
    ]);
    expect(loupe.window.bounds.x).toBe(BOUNDS.x);
    expect(m.pose()).toMatchObject({ x: 280, y: 290 });
    expect(m.selection()).toEqual([]);
  });
});
