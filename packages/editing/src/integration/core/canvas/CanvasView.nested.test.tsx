/**
 * A view placed inside another: its rect is measured from the outer view's,
 * its camera derives from the outer view's, and input and painting descend to
 * it before the outer view.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, act } from '@testing-library/react';
import { createRef, useEffect, type ReactNode, type Ref } from 'react';
import { SceneCanvas } from '@weasel-js/core';
import { CanvasView } from '@weasel-js/core';
import { createScene } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { View } from '@weasel-js/core';
import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/renderer';
import type { PolygonPath } from '@weasel-js/geom';
import type { CanvasViewCamera, SceneCanvasApi } from '@weasel-js/core';
import type { AimHeldViewProps, CameraHeldViewProps } from '@weasel-js/core';
import { ViewMarker } from '@weasel-js/core';
import { useOptionalViewRegistryForTests as useOptionalViewRegistry, type ViewRegistryForTests as ViewRegistry } from '@weasel-js/core/test-seams';
import { drawPreset } from '../../../presets/composites';

type D = { kind: 'rect' };
type P = { x: number; y: number; width: number; height: number };

/** The panel covers canvas (100..300, 0..200) and looks at world (1000, 0). */
const PANEL = { x: 100, y: 0, width: 200, height: 200 };
const PANEL_VIEW: View = { x: 1000, y: 0, scale: { x: 1, y: 1 } };

/** The inset sits 50px into the panel — canvas (150, 50) — and looks 1000
 *  further on at twice the panel's zoom: world (2000, 0) at 2×. */
const INSET = { x: 50, y: 50, width: 100, height: 100 };
const insetCamera = (outer: View): View => ({
  x: outer.x + 1000, y: outer.y, scale: { x: outer.scale.x * 2, y: outer.scale.y * 2 },
});

/** Canvas (180, 80) is inset-local (30, 30), world (2015, 15) through the
 *  inset — on `inInset`. Through the panel alone it is world (1080, 80), on
 *  `inPanel`, and on the canvas's own camera world (180, 80), on `underAll`. */
const PRESS = { x: 180, y: 80 };

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

function makeScene() {
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  const rect = (x: number, y: number) => scene.add({
    kind: 'mark', layer: 'main', pose: { x, y, width: 10, height: 10 }, data: { kind: 'rect' },
  });
  return { scene, inInset: rect(2010, 10), inPanel: rect(1075, 75), underAll: rect(175, 75) };
}

function pointer(el: Element, type: string, x: number, y: number) {
  el.dispatchEvent(new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId: 1, clientX: x, clientY: y,
    button: 0, buttons: type === 'pointerup' ? 0 : 1,
  }));
}

function press(el: Element, at: { x: number; y: number }, dx = 0) {
  act(() => {
    pointer(el, 'pointerdown', at.x, at.y);
    if (dx !== 0) {
      pointer(el, 'pointermove', at.x + dx / 2, at.y);
      pointer(el, 'pointermove', at.x + dx, at.y);
    }
    pointer(el, 'pointerup', at.x + dx, at.y);
  });
}

function mount(opts: {
  insetFirst?: boolean; inset?: typeof INSET; panelHides?: boolean;
  insetHeld?: CameraHeldViewProps | AimHeldViewProps; insetRef?: Ref<CanvasViewCamera>; extra?: ReactNode;
  surface?: { layerVisibility?: Record<string, boolean>; layerOrder?: string[] };
} = {}) {
  const s = makeScene();
  const ref = createRef<SceneCanvasApi>();
  let registry: ViewRegistry | null = null;
  function Probe() {
    const r = useOptionalViewRegistry();
    useEffect(() => { registry = r; });
    return null;
  }
  const inset = (
    <CanvasView key="inset" id="inset" parent="panel" bounds={opts.inset ?? INSET} cameraRef={opts.insetRef}
      {...(opts.insetHeld ?? { view: insetCamera })} />
  );
  const panel = (
    <CanvasView key="panel" id="panel" bounds={PANEL} defaultView={PANEL_VIEW}
      {...(opts.panelHides ? { layerVisibility: { 'scene:main': false } } : {})} />
  );
  const ui = (surface: object = {}) => (
    <SceneCanvas features={[drawPreset]} ref={ref} scene={s.scene} layers={{}} width={400} height={300} {...surface}>
      {opts.insetFirst ? [inset, panel] : [panel, inset]}
      {opts.extra}
      <Probe />
    </SceneCanvas>
  );
  const r = render(ui(opts.surface));
  const rerenderSurface = (surface: object) => r.rerender(ui(surface));
  return { ...s, rerenderSurface, canvas: r.container.querySelector('canvas')!, api: () => ref.current!, registry: () => registry! };
}

describe('a click inside a nested view', () => {
  it('selects what the nested view shows, not the view around it', () => {
    const h = mount();
    press(h.canvas, PRESS);
    expect(h.scene.getSelection()).toEqual([h.inInset]);
  });

  it('drags in the nested view’s world units: 40px at 2× is 20', () => {
    const h = mount();
    press(h.canvas, PRESS, 40);
    expect(h.scene.nodes.get(h.inInset as NodeId)!.pose).toMatchObject({ x: 2030, y: 10 });
  });

  it('lands in the nested view even when it mounted before the view around it', () => {
    const h = mount({ insetFirst: true });
    expect(h.registry().list().map((r) => r.id)).toEqual(['panel', 'inset']);
    press(h.canvas, PRESS);
    expect(h.scene.getSelection()).toEqual([h.inInset]);
  });

  it('leaves the view around it its own points', () => {
    const h = mount();
    expect(h.registry().resolver.at(null, 120, 20)).toMatchObject({ id: 'panel', world: { x: 1020, y: 20 } });
  });
});

describe('input to views the canvas hides or reorders', () => {
  const ids = (h: ReturnType<typeof mount>) => [h.registry().resolver.at(null, PRESS.x, PRESS.y).id, h.api().viewAt(PRESS).id];

  it('passes through a view the canvas does not paint', () => {
    expect(ids(mount({ surface: { layerVisibility: { inset: false } } }))).toEqual(['panel', 'panel']);
    expect(ids(mount({ surface: { layerOrder: ['scene:main'] } }))).toEqual([null, null]);
  });

  it('lands in whichever view is painted on top', () => {
    expect(ids(mount({ surface: { layerOrder: ['scene:main', 'inset', 'panel'] } }))).toEqual(['panel', 'panel']);
  });

  it('still reaches a view its host paints', () => {
    const hosted = <CanvasView id="hosted" bounds={PANEL} defaultView={PANEL_VIEW} paint={false} />;
    expect(ids(mount({ extra: hosted, surface: { layerOrder: ['scene:main', 'panel'] } }))).toEqual(['hosted', 'hosted']);
  });

  it('gives a press to a registered layer only where it is painted over the view', () => {
    const at = (layerOrder: string[]) => {
      const h = mount({ surface: { layerOrder } });
      act(() => { h.api().registerLayer({ id: 'hud', label: 'hud', space: 'screen', draw: () => [], hitTest: () => ({}) }); });
      return h.registry().resolver.at(null, PRESS.x, PRESS.y).id;
    };
    expect(at(['scene:main', 'panel', 'hud'])).toBeNull();
    expect(at(['scene:main', 'hud', 'panel'])).toBe('panel');
  });

  it('sends the rest of a drag to the canvas once its view is hidden', () => {
    const h = mount();
    const { resolver } = h.registry();
    expect(resolver.begin(1, PRESS.x, PRESS.y).id).toBe('inset');
    h.rerenderSurface({ layerVisibility: { inset: false } });
    expect(resolver.at(1, PRESS.x, PRESS.y).id).toBeNull();
  });
});

describe('a nested view overhanging the view around it', () => {
  /** Panel-local (150, 0): canvas (250..350), of which only (250..300) is on the panel. */
  const OVERHANG = { x: 150, y: 0, width: 100, height: 100 };

  it('takes input only where the outer view shows it', () => {
    const h = mount({ inset: OVERHANG });
    expect(h.registry().resolver.at(null, 260, 20).id).toBe('inset');
    expect(h.registry().resolver.at(null, 320, 20).id).toBeNull();
  });

  it('paints clipped to the outer view, after it', () => {
    const h = mount({ inset: OVERHANG });
    const inset = h.registry().list().find((r) => r.id === 'inset')!;
    const outer: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const [group] = inset.layer.draw({}, outer, { width: 400, height: 300, dpr: 1 });
    expect(group).toMatchObject({ kind: 'group', clip: { x: 0, y: 0, width: 50, height: 100 } });
    expect((group as GroupDrawCommand).transform![6]).toBe(250);
  });
});

describe('a nested view paints what the view around it paints', () => {
  it('passes over a scene layer the outer view hides', () => {
    const h = mount({ panelHides: true });
    const inset = h.registry().list().find((r) => r.id === 'inset')!;
    expect(inset.layerIsPainted('main')).toBe(false);
  });
});

describe('SceneCanvasApi.viewAt', () => {
  it('descends to the innermost view under a point', () => {
    const h = mount();
    expect(h.api().viewAt(PRESS)).toMatchObject({
      id: 'inset', view: { x: 2000, y: 0, scale: { x: 2, y: 2 } }, rect: { x: 150, y: 50, width: 100, height: 100 },
    });
  });

  it('passes over the view it is told to', () => {
    const h = mount();
    expect(h.api().viewAt(PRESS, { except: 'inset' })).toMatchObject({ id: 'panel', view: PANEL_VIEW });
  });

  it('answers with the canvas itself where no view is', () => {
    const h = mount();
    expect(h.api().viewAt({ x: 20, y: 20 })).toMatchObject({
      id: null, view: { x: 0, y: 0 }, rect: { x: 0, y: 0, width: 400, height: 300 },
    });
  });
});

describe('an aim-held view nested in another', () => {
  it("fits its aim to its own frame, measured from the outer view's camera", () => {
    const h = mount({ insetHeld: { aim: (outer) => ({ x: outer.x + 1000, y: outer.y, width: 50, height: 25 }) } });
    expect(h.api().viewAt(PRESS)).toMatchObject({
      id: 'inset', view: { x: 2000, y: -12.5, scale: { x: 2, y: 2 } }, rect: { x: 150, y: 50, width: 100, height: 100 },
    });
    expect(h.api().aimOf('inset')!.extent).toEqual({ x: 2000, y: 0, width: 50, height: 25 });
  });
});

describe('a marker of a nested view, drawn in the view around it', () => {
  /** The inset shows world (1010..1035, 160..185): panel px (10..35, 160..185), clear of the inset's own frame. */
  const INSET_VIEW: View = { x: 1010, y: 160, scale: { x: 4, y: 4 } };
  const marked = (insetRef?: Ref<CanvasViewCamera>) => mount({
    insetHeld: { defaultView: INSET_VIEW },
    insetRef,
    extra: <ViewMarker id="inset-aim" source="inset" target="panel" />,
  });

  it("paints the nested view's aim in the outer view's frame", () => {
    const h = marked();
    const panel = h.registry().list().find((r) => r.id === 'panel')!;
    const flat = (cmds: readonly DrawCommand[]): DrawCommand[] =>
      cmds.flatMap((c) => (c.kind === 'group' ? flat(c.children) : [c]));
    const outline = flat(panel.layer.draw({}, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300, dpr: 1 }))
      .find((c): c is PathDrawCommand => c.kind === 'path' && c.stroke?.dash !== undefined);
    expect(outline?.path.kind).toBe('polygon');
    expect(Array.from((outline!.path as PolygonPath).coords)).toEqual([10, 160, 35, 160, 35, 185, 10, 185]);
  });

  it('moves the nested view when dragged', () => {
    const insetRef = createRef<CanvasViewCamera>();
    const h = marked(insetRef);
    press(h.canvas, { x: 120, y: 170 }, 10);
    expect(insetRef.current!.getView()).toEqual({ ...INSET_VIEW, x: 1020 });
  });
});
