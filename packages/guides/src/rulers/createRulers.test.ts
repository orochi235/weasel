import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId, createScene, type CanvasExtensionApi, type ContributionFrameCtx, type RectPose, type RenderLayer,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import {
  createActionDeps, type ActionDeps, type ImmediateInvoker, type InvocationCtx, type OngoingInvoker,
} from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { METRIC_MM, type UnitScope } from '@weasel-js/quantity';
import type { Guide } from '../guides/types';
import { createGuidesLayer } from '../guides/layer';
import { createRulers, type RulersOptions } from './createRulers';
import { rulerPartAt } from './hit';

const PT: UnitScope = { system: { base: 'pt', units: { pt: 1, in: 72 } } };
const MM: UnitScope = { system: METRIC_MM, scale: 72 / 25.4 };
const VIEW: View = { x: -20, y: -20, scale: { x: 1, y: 1 } };
const MODS = { shift: false, alt: false, meta: false, ctrl: false };

function store() {
  const list: Guide[] = [];
  return {
    list,
    getGuides: () => list,
    // As `useGuides` does: an id already held is replaced in place, a new one goes in at `index`.
    addGuide: (g: Guide, index?: number) => {
      const i = list.findIndex((h) => h.id === g.id);
      if (i >= 0) list[i] = g;
      else list.splice(index ?? list.length, 0, g);
    },
    removeGuide: (id: string) => { const i = list.findIndex((g) => g.id === id); if (i >= 0) list.splice(i, 1); },
  };
}

function fixture(opts: Partial<RulersOptions> = {}) {
  const guides = store();
  const rulers = createRulers({ guides, root: PT, newGuideId: () => 'g1', ...opts });
  const layers: readonly RenderLayer<unknown>[] = rulers.contribution.layers ?? [];
  const api = {
    requestRedraw: () => {},
    getSurfaceRect: () => ({ x: 0, y: 0, width: 400, height: 300 }),
  } as unknown as CanvasExtensionApi;
  rulers.contribution.attach!(api, { get: () => undefined });
  rulers.contribution.beforePaint!({ view: VIEW } as ContributionFrameCtx);
  const action = (suffix: string) => rulers.contribution.actions!.find((a) => a.id === `rulers.${suffix}`)!;
  return { guides, rulers, layers, action };
}

const screenToWorld = (x: number, y: number) => ({ x: x + VIEW.x, y: y + VIEW.y });

function drag(action: ReturnType<ReturnType<typeof fixture>['action']>, deps: ActionDeps, part: string, from: { x: number; y: number }) {
  const at = (p: { x: number; y: number }): InvocationCtx => ({
    world: p, modifiers: MODS, deps,
    drag: { start: from, current: p, delta: { x: p.x - from.x, y: p.y - from.y }, affordance: { payload: { part } } as never },
  });
  const handle = (action.invoker as OngoingInvoker).start(at(from));
  return { move: (p: { x: number; y: number }) => handle.onMove?.(at(p)), end: (p: { x: number; y: number }, reason: 'commit' | 'cancel' = 'commit') => handle.onEnd?.(at(p), reason), handle };
}

describe('createRulers', () => {
  it('refuses a second canvas while one is attached, and keeps serving the first', () => {
    const { rulers } = fixture();
    const other = {
      registerLayer: () => () => {},
      requestRedraw: () => {},
      getSurfaceRect: () => ({ x: 0, y: 0, width: 10, height: 10 }),
    } as unknown as CanvasExtensionApi;
    expect(() => rulers.contribution.attach!(other, { get: () => undefined })).toThrow(/one canvas/);
    rulers.contribution.beforePaint!({ view: VIEW } as ContributionFrameCtx);
    expect(rulers.get().width).toBe(400);
  });

  it('forgets the canvas it was attached to when detached, and says so', () => {
    const rulers = createRulers({ guides: store(), root: PT });
    const api = { requestRedraw: () => {}, getSurfaceRect: () => ({ x: 0, y: 0, width: 400, height: 300 }) } as unknown as CanvasExtensionApi;
    const detach = rulers.contribution.attach!(api, { get: () => undefined }) as () => void;
    rulers.contribution.beforePaint!({ view: VIEW } as ContributionFrameCtx);
    (rulers.contribution.actions!.find((a) => a.id === 'rulers.pointer')!.invoker as ImmediateInvoker)
      .run({} as ActionDeps, { world: { x: 1, y: 1 }, over: true } as never);
    const heard = vi.fn();
    rulers.subscribe(heard);
    detach();
    expect(heard).toHaveBeenCalled();
    expect(rulers.get()).toMatchObject({ view: null, width: 0, height: 0, pointer: null, draft: null });
    expect(rulers.layout()).toBeNull();
  });

  it('hears the pointer leave the canvas with any keys held, as it hears it hover', () => {
    const { rulers } = fixture();
    const spec = (id: string) => rulers.contribution.bindings!.find((b) => b.opts?.id === id)!.spec;
    expect(spec('rulers.leave')).toEqual({ kind: 'hover', motion: 'leave', mods: ANY_MODS });
    expect(spec('rulers.hover')).toMatchObject({ mods: ANY_MODS });
  });

  it('claims presses on the strips along the top and left, and the corner', () => {
    const { layers } = fixture();
    const hit = layers.find((l) => l.id === 'rulers-hit')!;
    const partAt = (x: number, y: number) => {
      const w = screenToWorld(x, y);
      return (hit.hitTest!(w.x, w.y, undefined, VIEW, { width: 400, height: 300 }) as { initialScratch?: { part: string } } | null)?.initialScratch?.part ?? null;
    };
    expect([partAt(100, 10), partAt(10, 100), partAt(10, 10), partAt(100, 100)]).toEqual(['top', 'left', 'corner', null]);
    // The strips end with the 400 × 300 canvas.
    expect([partAt(450, 10), partAt(10, 350), partAt(399, 10), partAt(10, 299)]).toEqual([null, null, 'top', 'left']);
  });

  it('ends the strips at the canvas, and runs them on while the canvas has no size', () => {
    expect(rulerPartAt(5, 299, 20, { width: 400, height: 300 })).toBe('left');
    expect(rulerPartAt(5, 300, 20, { width: 400, height: 300 })).toBeNull();
    expect(rulerPartAt(5, 300, 20, { width: 0, height: 0 })).toBe('left');
    expect(rulerPartAt(400, 5, 20)).toBe('top');
  });

  it('moves a placed guide released past the canvas beside a ruler, rather than removing it', () => {
    const { guides, action } = fixture();
    guides.addGuide({ id: 'v', axis: 'x', offset: 100 });
    const deps = { view: { get: () => VIEW } } as unknown as ActionDeps;
    const from = screenToWorld(120, 150);
    const at = (p: { x: number; y: number }): InvocationCtx => ({
      world: p, modifiers: MODS, deps,
      drag: { start: from, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { part: 'guide', guide: guides.list[0] } } as never },
    });
    const handle = (action('guide').invoker as OngoingInvoker).start(at(from));
    handle.onEnd?.(at(screenToWorld(450, 10)), 'commit');
    expect(guides.list).toEqual([{ id: 'v', axis: 'x', offset: 430 }]);
  });

  it('follows the view and the canvas size, and lays out both rulers', () => {
    const { rulers } = fixture({ majorPx: 72 });
    expect(rulers.get()).toMatchObject({ view: VIEW, width: 400, height: 300 });
    const layout = rulers.layout()!;
    // World zero sits 20 px in; a point is a pixel, so 1 in is 72 px.
    expect(layout.top.ticks.filter((t) => t.major).map((t) => [t.at, t.label])).toEqual([[20, '0'], [92, '1'], [164, '2'], [236, '3'], [308, '4'], [380, '5']]);
    expect(layout.left.unit).toBe('in');
  });

  it('places a horizontal guide dragged off the top ruler, as one undo step on the scene', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const { guides, rulers, action } = fixture();
    const deps = { scene, view: { get: () => VIEW } } as unknown as ActionDeps;
    const d = drag(action('guide'), deps, 'top', screenToWorld(100, 10));
    expect(rulers.get().draft).toBeNull();
    d.move(screenToWorld(120, 80));
    expect(rulers.get().draft).toEqual({ id: 'g1', axis: 'y', offset: 60 });
    d.end(screenToWorld(120, 90));
    expect(rulers.get().draft).toBeNull();
    expect(guides.list).toEqual([{ id: 'g1', axis: 'y', offset: 70 }]);
    scene.undo();
    expect(guides.list).toEqual([]);
    scene.redo();
    expect(guides.list).toEqual([{ id: 'g1', axis: 'y', offset: 70 }]);
  });

  it('places a vertical guide off the left ruler through the commit hook', () => {
    const { guides, action } = fixture();
    const applyOps = vi.fn((ops: { apply(a: unknown): void }[]) => { for (const op of ops) op.apply(undefined); });
    const d = drag(action('guide'), { applyOps, view: { get: () => VIEW } } as unknown as ActionDeps, 'left', screenToWorld(10, 100));
    d.end(screenToWorld(150, 100));
    expect(applyOps).toHaveBeenCalledWith([expect.objectContaining({ label: 'Add Guide' })], 'Add Guide');
    expect(guides.list).toEqual([{ id: 'g1', axis: 'x', offset: 130 }]);
  });

  it('places nothing when released back over its ruler, or canceled', () => {
    const { guides, action } = fixture();
    const deps = { view: { get: () => VIEW } } as unknown as ActionDeps;
    const back = drag(action('guide'), deps, 'top', screenToWorld(100, 10));
    back.move(screenToWorld(100, 80));
    back.end(screenToWorld(100, 5));
    const canceled = drag(action('guide'), deps, 'top', screenToWorld(100, 10));
    canceled.end(screenToWorld(100, 80), 'cancel');
    expect(guides.list).toEqual([]);
  });

  it('places nothing when released in the corner box, off either ruler', () => {
    const { guides, action } = fixture();
    const deps = { view: { get: () => VIEW } } as unknown as ActionDeps;
    drag(action('guide'), deps, 'top', screenToWorld(30, 10)).end(screenToWorld(10, 10));
    drag(action('guide'), deps, 'left', screenToWorld(10, 30)).end(screenToWorld(10, 10));
    expect(guides.list).toEqual([]);
    // The other ruler's strip is a place to release: only its own ruler cancels.
    drag(action('guide'), deps, 'top', screenToWorld(100, 10)).end(screenToWorld(10, 100));
    expect(guides.list).toEqual([{ id: 'g1', axis: 'y', offset: 80 }]);
  });

  it('claims a press near a placed guide, off the rulers', () => {
    const { guides, layers } = fixture();
    guides.addGuide({ id: 'h', axis: 'y', offset: 100 });
    const hit = layers.find((l) => l.id === 'rulers-hit')!;
    const at = (x: number, y: number) => {
      const w = screenToWorld(x, y);
      return (hit.hitTest!(w.x, w.y, undefined, VIEW, { width: 400, height: 300 }) as { initialScratch?: unknown } | null)?.initialScratch ?? null;
    };
    // World y 100 is screen y 120.
    expect(at(200, 123)).toEqual({ part: 'guide', guide: { id: 'h', axis: 'y', offset: 100 } });
    expect(at(200, 130)).toBeNull();
  });

  it('hit-tests guides held by a class-based store, keeping its receiver', () => {
    class Store {
      guides: Guide[] = [{ id: 'h', axis: 'y', offset: 100 }];
      getGuides(): readonly Guide[] { return this.guides; }
      addGuide(g: Guide): void { this.guides.push(g); }
      removeGuide(id: string): void { this.guides = this.guides.filter((g) => g.id !== id); }
    }
    const { layers } = fixture({ guides: new Store() });
    const hit = layers.find((l) => l.id === 'rulers-hit')!;
    const w = screenToWorld(200, 120);
    expect(() => hit.hitTest!(w.x, w.y, undefined, VIEW, { width: 400, height: 300 })).not.toThrow();
    expect((hit.hitTest!(w.x, w.y, undefined, VIEW, { width: 400, height: 300 }) as { initialScratch?: { part: string } }).initialScratch?.part).toBe('guide');
  });

  it('claims a press near a spanned guide only along the stretch it is drawn over', () => {
    const { guides, layers } = fixture();
    guides.addGuide({ id: 'v', axis: 'x', offset: 100, span: { min: 0, max: 50 } });
    const hit = layers.find((l) => l.id === 'rulers-hit')!;
    const at = (x: number, y: number) => {
      const w = screenToWorld(x, y);
      return (hit.hitTest!(w.x, w.y, undefined, VIEW, { width: 400, height: 300 }) as { initialScratch?: { part: string } } | null)?.initialScratch?.part ?? null;
    };
    // World x 100 is screen x 120; the span runs down screen y 20..70.
    expect(at(121, 40)).toBe('guide');
    expect(at(121, 73)).toBe('guide');
    expect(at(121, 200)).toBeNull();
  });

  it('moves a placed guide, and removes one dropped on a ruler, each one undo step', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const { guides, rulers, action } = fixture();
    const placed: Guide = { id: 'v', axis: 'x', offset: 100 };
    guides.addGuide(placed);
    const deps = { scene, view: { get: () => VIEW } } as unknown as ActionDeps;
    const grab = (from: { x: number; y: number }) => {
      const at = (p: { x: number; y: number }): InvocationCtx => ({
        world: p, modifiers: MODS, deps,
        drag: { start: from, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { part: 'guide', guide: guides.list[0] } } as never },
      });
      const handle = (action('guide').invoker as OngoingInvoker).start(at(from));
      return { move: (p: { x: number; y: number }) => handle.onMove?.(at(p)), end: (p: { x: number; y: number }) => handle.onEnd?.(at(p), 'commit') };
    };
    const move = grab({ x: 100, y: 50 });
    move.move({ x: 140, y: 50 });
    expect(rulers.get().draft).toEqual({ id: 'v', axis: 'x', offset: 140 });
    expect(rulers.settled(guides.list)).toEqual([]);
    move.end({ x: 150, y: 50 });
    expect(guides.list).toEqual([{ id: 'v', axis: 'x', offset: 150 }]);
    expect(rulers.settled(guides.list)).toBe(guides.list);
    scene.undo();
    expect(guides.list).toEqual([placed]);
    scene.redo();
    // Back onto the top ruler: screen y 5.
    grab({ x: 150, y: 50 }).end(screenToWorld(170, 5));
    expect(guides.list).toEqual([]);
    scene.undo();
    expect(guides.list).toEqual([{ id: 'v', axis: 'x', offset: 150 }]);
  });

  it('draws a spanned guide being moved over its span, as the settled guides draw it', () => {
    const { guides, rulers, layers, action } = fixture();
    guides.addGuide({ id: 'v', axis: 'x', offset: 100, span: { min: 30, max: 60 } });
    const deps = { view: { get: () => VIEW } } as unknown as ActionDeps;
    const at = (p: { x: number; y: number }): InvocationCtx => ({
      world: p, modifiers: MODS, deps,
      drag: { start: { x: 100, y: 40 }, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { part: 'guide', guide: guides.list[0] } } as never },
    });
    const handle = (action('guide').invoker as OngoingInvoker).start(at({ x: 100, y: 40 }));
    handle.onMove?.(at({ x: 140, y: 40 }));
    const draft = rulers.get().draft!;
    expect(draft.span).toEqual({ min: 30, max: 60 });
    const dims = { width: 400, height: 300, dpr: 1 };
    const drawn = layers.find((l) => l.id === 'rulers-draft')!.draw(undefined, VIEW, dims);
    expect(drawn).toEqual(createGuidesLayer({ getGuides: () => [draft] }).draw(undefined, VIEW, dims));
  });

  it('moves a placed guide by the pointer\'s travel, not to where it grabbed beside the line', () => {
    const { guides, action } = fixture();
    guides.addGuide({ id: 'v', axis: 'x', offset: 100 });
    const pressed: { x: number; y: number }[] = [];
    const snap = { begin: (req: { press: { x: number; y: number } }) => {
      pressed.push(req.press);
      return { at: (p: { x: number; y: number }) => ({ point: p }), end: () => {} };
    } };
    const grab = (deps: ActionDeps) => {
      const from = { x: 103, y: 50 };
      const at = (p: { x: number; y: number }): InvocationCtx => ({
        world: p, modifiers: MODS, deps,
        drag: { start: from, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { part: 'guide', guide: guides.list[0] } } as never },
      });
      const handle = (action('guide').invoker as OngoingInvoker).start(at(from));
      return { end: (p: { x: number; y: number }) => handle.onEnd?.(at(p), 'commit') };
    };
    grab({ snap, view: { get: () => VIEW } } as unknown as ActionDeps).end({ x: 123, y: 50 });
    expect(guides.list).toEqual([{ id: 'v', axis: 'x', offset: 120 }]);
    // The snap session hears the guide's line at the press, not the pointer beside it.
    expect(pressed).toEqual([{ x: 100, y: 50 }]);
    // A press and release in place, beside the line, commits nothing.
    const applyOps = vi.fn();
    grab({ applyOps, view: { get: () => VIEW } } as unknown as ActionDeps).end({ x: 103, y: 50 });
    expect(applyOps).not.toHaveBeenCalled();
    expect(guides.list).toEqual([{ id: 'v', axis: 'x', offset: 120 }]);
  });

  it('keeps a moved guide out of the settled guides while it is over a ruler, until the drag ends', () => {
    const { guides, rulers, layers, action } = fixture();
    guides.addGuide({ id: 'v', axis: 'x', offset: 100 });
    const repaint = vi.fn();
    layers.find((l) => l.id === 'rulers-draft')!.subscribe!(repaint);
    const deps = { view: { get: () => VIEW } } as unknown as ActionDeps;
    const grab = () => {
      const from = { x: 100, y: 50 };
      const at = (p: { x: number; y: number }): InvocationCtx => ({
        world: p, modifiers: MODS, deps,
        drag: { start: from, current: p, delta: { x: 0, y: 0 }, affordance: { payload: { part: 'guide', guide: guides.list[0] } } as never },
      });
      const handle = (action('guide').invoker as OngoingInvoker).start(at(from));
      return { move: (p: { x: number; y: number }) => handle.onMove?.(at(p)), end: (p: { x: number; y: number }, reason: 'commit' | 'cancel') => handle.onEnd?.(at(p), reason) };
    };
    const g = grab();
    g.move({ x: 140, y: 50 });
    expect(rulers.settled(guides.list)).toEqual([]);
    // Over the top ruler: no draft, and the guide stays out of the settled ones.
    g.move(screenToWorld(160, 5));
    expect(rulers.get().draft).toBeNull();
    expect(rulers.settled(guides.list)).toEqual([]);
    // Canceled there, it is back where it was, and the canvas hears so.
    repaint.mockClear();
    g.end(screenToWorld(160, 5), 'cancel');
    expect(rulers.get().moving).toBeNull();
    expect(repaint).toHaveBeenCalled();
    expect(rulers.settled(guides.list)).toEqual([{ id: 'v', axis: 'x', offset: 100 }]);
    // Committed there, it is removed.
    const h = grab();
    h.move(screenToWorld(160, 5));
    expect(rulers.settled(guides.list)).toEqual([]);
    h.end(screenToWorld(160, 5), 'commit');
    expect(guides.list).toEqual([]);
    expect(rulers.get().moving).toBeNull();
  });

  it('lands the guide where the snap dep puts it', () => {
    const { guides, action } = fixture();
    const end = vi.fn();
    const snap = { begin: () => ({ at: (p: { x: number; y: number }) => ({ point: { x: p.x, y: Math.round(p.y / 50) * 50 } }), end }) };
    const d = drag(action('guide'), { snap, view: { get: () => VIEW } } as unknown as ActionDeps, 'top', screenToWorld(100, 10));
    d.end(screenToWorld(100, 88));
    expect(guides.list).toEqual([{ id: 'g1', axis: 'y', offset: 50 }]);
    expect(end).toHaveBeenCalled();
  });

  it('suspends the snap session while the guide is over a ruler, and snaps again off it', () => {
    const { action } = fixture();
    const asked: boolean[] = [];
    const end = vi.fn();
    const snap = { begin: () => ({ at: (p: { x: number; y: number }, mods: { suspend: boolean }) => { asked.push(mods.suspend); return { point: p }; }, end }) };
    const d = drag(action('guide'), { snap, view: { get: () => VIEW } } as unknown as ActionDeps, 'top', screenToWorld(100, 10));
    d.move(screenToWorld(100, 80));
    d.move(screenToWorld(100, 5));
    d.move(screenToWorld(100, 90));
    expect(asked).toEqual([true, false, true, false]);
    expect(end).not.toHaveBeenCalled();
  });

  it('reads the frame under the pointer, and the document once it leaves', () => {
    const scene = createScene<object, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('part'), kind: 'group', layer: 'main', parent: null, units: MM, pose: { x: 100, y: 50, width: 200, height: 100 }, data: {} }],
    });
    const { rulers, action } = fixture();
    const run = (action('pointer').invoker as ImmediateInvoker).run;
    run({ scene } as unknown as ActionDeps, { world: { x: 150, y: 80 }, over: true } as never);
    expect(rulers.get()).toMatchObject({ pointer: { x: 150, y: 80 }, frame: { id: 'part', scopes: [PT, MM], origin: { x: 100, y: 50 } } });
    expect(rulers.layout()!.top.unit).toMatch(/^(mm|cm)$/);
    run({ scene } as unknown as ActionDeps, { over: false } as never);
    expect(rulers.get()).toMatchObject({ pointer: null, frame: { id: null, scopes: [PT] } });
  });

  it('repaints the canvas for the guide being placed, not for every pointer move', () => {
    const { layers, action } = fixture();
    const draft = layers.find((l) => l.id === 'rulers-draft')!;
    const repaint = vi.fn();
    draft.subscribe!(repaint);
    (action('pointer').invoker as ImmediateInvoker).run({} as ActionDeps, { world: { x: 1, y: 1 }, over: true } as never);
    expect(repaint).not.toHaveBeenCalled();
    drag(action('guide'), { view: { get: () => VIEW } } as unknown as ActionDeps, 'top', screenToWorld(100, 10)).move(screenToWorld(100, 80));
    expect(repaint).toHaveBeenCalledTimes(1);
  });

  it('reads the left ruler upward for a document whose y runs up the screen', () => {
    const { rulers } = fixture({ majorPx: 72, yAxis: 'up' });
    // Canvas world y 52 is 72 px below the top, where the upward document reads -1 in.
    const majors = rulers.layout()!.left.ticks.filter((t) => t.major).map((t) => [t.at, t.label]);
    expect(majors.slice(0, 3)).toEqual([[20, '0'], [92, '−1'], [164, '−2']]);
  });

  it('follows a view and size a host reports without a canvas', () => {
    const rulers = createRulers({ guides: store(), root: PT });
    const view: View = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    rulers.follow(view, { width: 300, height: 200 });
    expect(rulers.get()).toMatchObject({ view, width: 300, height: 200 });
    const heard = vi.fn();
    rulers.subscribe(heard);
    rulers.follow({ ...view, scale: { x: 2, y: 2 } }, { width: 300, height: 200 });
    expect(heard).not.toHaveBeenCalled();
  });

  it('declares every dep its actions read, so a dispatcher\'s guarded deps let a drag run', () => {
    const { guides, action } = fixture();
    const registry = { get: (name: string) => (name === 'view' ? { get: () => VIEW } : undefined) };
    const deps = createActionDeps(action('guide'), registry as never);
    const d = drag(action('guide'), deps, 'top', screenToWorld(100, 10));
    d.end(screenToWorld(100, 80));
    expect(guides.list).toEqual([{ id: 'g1', axis: 'y', offset: 60 }]);
    const pointer = action('pointer');
    expect(() => (pointer.invoker as ImmediateInvoker).run(createActionDeps(pointer, registry as never), { world: { x: 1, y: 1 }, over: true } as never)).not.toThrow();
  });
});
