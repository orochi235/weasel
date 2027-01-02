import { describe, it, expect } from 'vitest';
import { scopeBindings, type Action, type InvocationCtx } from '@weasel-js/routing';
import type { ClaimableGesture } from '@weasel-js/gestures';
import type { View } from '@weasel-js/geom';
import { createHudContribution, HUD_AFFORDANCE_KIND } from './tool';
import { claimsOf, type HudPointerEvent, type Widget } from './widget';
import type { Hud } from './hud';

function stubWidget(seen: HudPointerEvent[]): Widget {
  return {
    id: 'w',
    bounds: { x: 0, y: 0, width: 10, height: 10 },
    hidden: false,
    draw: () => [],
    hitTest: () => true,
    onPointer: (evt): void => { seen.push(evt); },
    dispose: () => {},
  };
}

/** The layer's payload for a hit on `widget` alone: each gesture it claims goes to it. */
const hitOn = (widget: Widget, hud?: Hud) => ({
  widget, claimants: Object.fromEntries(claimsOf(widget).map((k) => [k, widget])), ...(hud ? { hud } : {}),
});

const VIEW: View = { x: -100, y: -50, scale: { x: 2, y: 2 } };

function ctx(over: Partial<InvocationCtx>): InvocationCtx {
  return {
    world: { x: 0, y: 0 },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {},
    ...over,
  } as InvocationCtx;
}

function actionById(id: string): Action {
  const tool = createHudContribution() as unknown as { actions: Action[] };
  const found = tool.actions.find((a) => a.id === id);
  if (!found) throw new Error(`no action ${id}`);
  return found;
}

describe('hud.drag', () => {
  it('converts move/end world points with the view captured at start', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    const deps = { view: { get: () => VIEW } };
    const start = actionById('hud.drag').invoker as {
      start(c: InvocationCtx): {
        onMove?(c: InvocationCtx): void;
        onEnd?(c: InvocationCtx, reason: 'commit' | 'cancel'): void;
      };
    };

    const handle = start.start(ctx({
      deps,
      drag: {
        start: { x: 0, y: 0 },
        current: { x: 0, y: 0 },
        delta: { x: 0, y: 0 },
        affordance: { kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget) },
      },
    } as Partial<InvocationCtx>));

    // The dispatcher builds every move/end pump ctx with an empty dep bag.
    handle.onMove?.(ctx({ world: { x: 0, y: 0 } }));
    handle.onEnd?.(ctx({ world: { x: 50, y: 25 } }), 'commit');

    expect(seen).toEqual([
      { type: 'move', x: 200, y: 100, native: null },
      { type: 'up', x: 300, y: 150, native: null },
    ]);
  });
});

describe('hud.drag on a widget taken away mid-drag', () => {
  type Handle = { onMove?(c: InvocationCtx): void; onEnd?(c: InvocationCtx, reason: 'commit' | 'cancel'): void };
  const begin = (widget: Widget, hud?: Hud): Handle =>
    (actionById('hud.drag').invoker as { start(c: InvocationCtx): Handle }).start(ctx({
      deps: { view: { get: () => VIEW } },
      drag: {
        start: { x: 0, y: 0 }, current: { x: 0, y: 0 }, delta: { x: 0, y: 0 },
        affordance: { kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget, hud) },
      },
    } as Partial<InvocationCtx>));

  it('a disposed widget hears no later move or end', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    const handle = begin(widget);
    (widget as { disposed?: boolean }).disposed = true;
    handle.onMove?.(ctx({}));
    handle.onEnd?.(ctx({}), 'commit');
    expect(seen).toEqual([]);
  });

  it('a widget removed from its HUD hears no later move or end', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    const hud = { widgets: () => [] as Widget[] } as unknown as Hud;
    const handle = begin(widget, hud);
    handle.onMove?.(ctx({}));
    handle.onEnd?.(ctx({}), 'cancel');
    expect(seen).toEqual([]);
  });
});

describe('createHudContribution eligibility', () => {
  it('is live at ambient scope whatever tool is focused', () => {
    // The HUD floats over the active tool. Nothing here passes it in an
    // "ambient" slot — the entry's own declaration is what puts it there.
    const scoped = scopeBindings([createHudContribution()], {
      focusedId: 'rect',
    });
    expect(scoped).toHaveLength(7);
    expect(new Set(scoped.map((s) => s.scope))).toEqual(new Set(['ambient']));
    expect(scoped.map((s) => s.binding.actionId)).toEqual([
      'hud.press', 'hud.release', 'hud.drag',
      'hud.doubleClick', 'hud.contextMenu', 'hud.longPress', 'hud.wheel',
    ]);
  });
});

describe('the non-pointer gestures', () => {
  const deps = { view: { get: () => VIEW } };
  const affordanceFor = (widget: Widget) => ({ kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget) });

  /** World (0,0) under VIEW (x: -100, y: -50, scale 2) lands at screen (200, 100). */
  const SCREEN_OF_ORIGIN = { x: 200, y: 100 };

  function runImmediate(id: string, params: Record<string, unknown>): void {
    const invoker = actionById(id).invoker as { run(d: unknown, p: unknown): void };
    invoker.run(deps, params);
  }

  it.each([
    ['hud.doubleClick', 'doubleclick'],
    ['hud.contextMenu', 'contextmenu'],
    ['hud.longPress', 'longpress'],
  ])('%s delivers a %s at the converted screen point', (actionId, type) => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    runImmediate(actionId, { world: { x: 0, y: 0 }, affordance: affordanceFor(widget) });
    expect(seen).toEqual([{ type, ...SCREEN_OF_ORIGIN, native: null }]);
  });

  it('hud.wheel delivers canvas-local coords without a view conversion', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    runImmediate('hud.wheel', {
      clientX: 12, clientY: 34, deltaX: 0, deltaY: 10, affordance: affordanceFor({ ...widget, claims: ['wheel'] }),
    });
    expect(seen).toEqual([
      { type: 'wheel', x: 12, y: 34, deltaX: 0, deltaY: 10, native: null },
    ]);
  });

  it('hud.wheel uses the mapped world point when the canvas overrides client mapping', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    runImmediate('hud.wheel', {
      world: { x: 0, y: 0 }, clientX: 12, clientY: 34, deltaY: 10, affordance: affordanceFor({ ...widget, claims: ['wheel'] }),
    });
    expect(seen).toEqual([
      { type: 'wheel', ...SCREEN_OF_ORIGIN, deltaX: 0, deltaY: 10, native: null },
    ]);
  });

  it('every action ignores an affordance carrying no widget', () => {
    for (const id of ['hud.doubleClick', 'hud.contextMenu', 'hud.longPress', 'hud.wheel']) {
      expect(() => runImmediate(id, { world: { x: 0, y: 0 }, clientX: 0, clientY: 0 })).not.toThrow();
    }
  });
});

describe('binding targets gate on the widget claim set', () => {
  function kindOfFor(specKind: string): (hit: unknown) => boolean {
    const binding = createHudContribution().bindings!.find((b) => b.spec.kind === specKind);
    if (!binding) throw new Error(`no binding for ${specKind}`);
    return (binding.spec as { target: { kindOf: (hit: unknown) => boolean } }).target.kindOf;
  }

  function hitFor(claims?: readonly ClaimableGesture[]): unknown {
    const widget = { ...stubWidget([]), ...(claims !== undefined ? { claims } : {}) };
    return { kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget) };
  }

  it('binds all seven kinds', () => {
    expect(createHudContribution().bindings!.map((b) => b.spec.kind)).toEqual([
      'pointerDown', 'click', 'drag', 'doubleClick', 'contextMenu', 'longPress', 'wheel',
    ]);
  });

  it('a widget declaring nothing fails the wheel target and passes the rest', () => {
    expect(kindOfFor('wheel')(hitFor())).toBe(false);
    expect(kindOfFor('doubleClick')(hitFor())).toBe(true);
    expect(kindOfFor('contextMenu')(hitFor())).toBe(true);
    expect(kindOfFor('longPress')(hitFor())).toBe(true);
    expect(kindOfFor('drag')(hitFor())).toBe(true);
  });

  it('a widget that claims wheel passes it', () => {
    expect(kindOfFor('wheel')(hitFor(['pointer', 'wheel']))).toBe(true);
  });

  it('a widget that claims only pointer fails every other target', () => {
    expect(kindOfFor('pointerDown')(hitFor(['pointer']))).toBe(true);
    expect(kindOfFor('doubleClick')(hitFor(['pointer']))).toBe(false);
    expect(kindOfFor('contextMenu')(hitFor(['pointer']))).toBe(false);
  });

  it('declines a hit that is not the HUD layer', () => {
    expect(kindOfFor('drag')({ kind: 'handle:top-left' })).toBe(false);
    expect(kindOfFor('drag')(null)).toBe(false);
  });

  it('declines a hit on a widget disposed or taken off its HUD since the press', () => {
    const widget = stubWidget([]);
    const hud = { widgets: () => [] as Widget[] } as unknown as Hud;
    expect(kindOfFor('drag')({ kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget, hud) })).toBe(false);
    expect(kindOfFor('click')({ kind: HUD_AFFORDANCE_KIND, payload: hitOn({ ...widget, disposed: true }) })).toBe(false);
  });

  it('every target declares that it reads the affordance', () => {
    for (const b of createHudContribution().bindings!) {
      const kindOf = (b.spec as { target: { kindOf: { readsAffordance?: boolean } } }).target.kindOf;
      expect(kindOf.readsAffordance).toBe(true);
    }
  });
});

describe('the immediate actions on a widget taken away since the press', () => {
  const deps = { view: { get: () => VIEW } };
  const run = (id: string, widget: Widget, hud?: Hud): void =>
    (actionById(id).invoker as { run(d: unknown, p: unknown): void }).run(deps, {
      world: { x: 0, y: 0 }, clientX: 0, clientY: 0, deltaY: 1,
      affordance: { kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget, hud) },
    });
  const IDS = ['hud.press', 'hud.release', 'hud.doubleClick', 'hud.contextMenu', 'hud.longPress', 'hud.wheel'];

  it.each(IDS)('%s skips a disposed widget', (id) => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    (widget as { disposed?: boolean }).disposed = true;
    run(id, widget);
    expect(seen).toEqual([]);
  });

  it.each(IDS)('%s skips a widget removed from its HUD', (id) => {
    const seen: HudPointerEvent[] = [];
    const hud = { widgets: () => [] as Widget[] } as unknown as Hud;
    run(id, stubWidget(seen), hud);
    expect(seen).toEqual([]);
  });
});

describe('a press on a widget hidden before its release', () => {
  const deps = { view: { get: () => VIEW } };
  const hidden = (seen: HudPointerEvent[]): Widget => ({ ...stubWidget(seen), hidden: true });
  const affordance = (widget: Widget) => ({ kind: HUD_AFFORDANCE_KIND, payload: hitOn(widget) });

  it('a click ends it with cancel, not up', () => {
    const seen: HudPointerEvent[] = [];
    (actionById('hud.release').invoker as { run(d: unknown, p: unknown): void })
      .run(deps, { world: { x: 0, y: 0 }, affordance: affordance(hidden(seen)) });
    expect(seen.map((e) => e.type)).toEqual(['cancel']);
  });

  it('a drag committing ends it with cancel, not up', () => {
    const seen: HudPointerEvent[] = [];
    const widget = stubWidget(seen);
    type Handle = { onEnd?(c: InvocationCtx, reason: 'commit' | 'cancel'): void };
    const handle = (actionById('hud.drag').invoker as { start(c: InvocationCtx): Handle }).start(ctx({
      deps,
      drag: { start: { x: 0, y: 0 }, current: { x: 0, y: 0 }, delta: { x: 0, y: 0 }, affordance: affordance(widget) },
    } as Partial<InvocationCtx>));
    (widget as { hidden: boolean }).hidden = true;
    handle.onEnd?.(ctx({}), 'commit');
    expect(seen.map((e) => e.type)).toEqual(['cancel']);
  });
});
