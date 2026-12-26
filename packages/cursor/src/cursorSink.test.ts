import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { createCursorSink } from './cursorSink';
import { brushRing } from './brushRing';
import { createPaintedCursorState } from './paintedCursorState';
import { resolveCursor } from './resolve';
import type { ResolvedCursor } from './resolve';

const ring = { kind: 'painted', glyph: 'brush', angle: 0, worldRadius: 12 } as const;

function harness(initial = '') {
  const el = { style: { cursor: initial } };
  const painted = createPaintedCursorState();
  painted.setPointer(5, 5);
  const sink = createCursorSink({ element: () => el, painted: () => painted });
  return { el, painted, sink };
}

describe('createCursorSink', () => {
  it('lets go of a painted state once it holds neither slot there, while the sink lives on', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const el = { style: { cursor: '' } };
    let painted: ReturnType<typeof createPaintedCursorState> | undefined = createPaintedCursorState();
    const sink = createCursorSink({ element: () => el, painted: () => painted });
    const held = new WeakRef(painted);
    sink.setBase(ring);
    sink.setOverride({ kind: 'css', css: 'grab' });
    sink.setOverride(null);
    sink.release!();
    painted = undefined;
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    gc();
    expect(held.deref()).toBeUndefined();
    // Still a working sink.
    painted = createPaintedCursorState();
    sink.setBase(ring);
    expect(painted.active()).toBe(true);
  });

  it('gives the element and the painted base back on release, after any override clears', () => {
    const { el, painted, sink } = harness('help');
    sink.setBase(ring);
    expect(el.style.cursor).toBe('none');
    expect(painted.active()).toBe(true);
    sink.setOverride({ kind: 'css', css: 'grab' });
    sink.release!();
    expect(el.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('help');
    expect(painted.active()).toBe(false);
  });

  it("shows a painted cursor's fallback where no painted layer draws it", () => {
    const el = { style: { cursor: '' } };
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(resolveCursor(brushRing(5, 'world')));
    expect(el.style.cursor).toBe('crosshair');
    sink.setOverride({ kind: 'painted', glyph: 'rotate', angle: 0, size: 200 });
    expect(el.style.cursor).toBe('default');
    const { el: drawn, sink: layered } = harness();
    layered.setBase(resolveCursor(brushRing(5, 'world')));
    expect(drawn.style.cursor).toBe('none');
  });

  it('puts the base back when the override clears', () => {
    const { el, sink } = harness();
    sink.setBase({ kind: 'css', css: 'crosshair' });
    expect(el.style.cursor).toBe('crosshair');
    sink.setOverride({ kind: 'css', css: 'nwse-resize' });
    expect(el.style.cursor).toBe('nwse-resize');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('crosshair');
  });

  it('keeps an override through a base change, then shows the new base', () => {
    const { el, sink } = harness();
    sink.setBase({ kind: 'css', css: 'crosshair' });
    sink.setOverride({ kind: 'css', css: 'grab' });
    sink.setBase({ kind: 'css', css: 'wait' });
    expect(el.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('wait');
  });

  it('shows the rest value when the base is null', () => {
    const { el, sink } = harness();
    sink.setBase(null, 'pointer');
    sink.setOverride({ kind: 'css', css: 'grab' });
    sink.setOverride(null);
    expect(el.style.cursor).toBe('pointer');
  });

  it('with no base set, removes only an override it wrote, putting back the cursor it replaced', () => {
    const { el, sink } = harness('help');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('help');
    sink.setOverride({ kind: 'css', css: 'grab' });
    sink.setOverride({ kind: 'css', css: 'move' });
    sink.setOverride(null);
    expect(el.style.cursor).toBe('help');
  });

  it('with no base set, leaves a cursor other code wrote over its override', () => {
    const { el, sink } = harness('help');
    sink.setOverride({ kind: 'css', css: 'grab' });
    el.style.cursor = 'wait';
    sink.setOverride(null);
    expect(el.style.cursor).toBe('wait');
  });

  it('hides the native cursor and paints a painted one', () => {
    const { el, painted, sink } = harness();
    sink.setBase(ring);
    expect(el.style.cursor).toBe('none');
    expect(painted.current()?.cursor).toEqual(ring);
  });

  it('a CSS override silences a painted base, which returns when it clears', () => {
    const { el, painted, sink } = harness();
    sink.setBase(ring);
    sink.setOverride({ kind: 'css', css: 'grab' });
    expect(el.style.cursor).toBe('grab');
    expect(painted.current()).toBeNull();
    sink.setOverride(null);
    expect(el.style.cursor).toBe('none');
    painted.setPointer(6, 6);
    expect(painted.current()?.cursor).toEqual(ring);
  });

  it('reads an empty CSS cursor as no cursor', () => {
    const { el, sink } = harness();
    sink.setBase({ kind: 'css', css: 'crosshair' });
    sink.setOverride({ kind: 'css', css: '' });
    expect(el.style.cursor).toBe('crosshair');
  });

  it('gives the element an override was on back its cursor when the target element changes', () => {
    const a = { style: { cursor: 'help' } };
    const b = { style: { cursor: '' } };
    let el = a;
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride({ kind: 'css', css: 'grab' });
    el = b;
    sink.setOverride(null);
    expect(a.style.cursor).toBe('help');
    expect(b.style.cursor).toBe('');
  });

  it('with no base set, a replaced override puts back a cursor other code wrote under it', () => {
    const { el, sink } = harness('help');
    sink.setOverride({ kind: 'css', css: 'grab' });
    el.style.cursor = 'wait';
    sink.setOverride({ kind: 'css', css: 'move' });
    sink.setOverride(null);
    expect(el.style.cursor).toBe('wait');
  });

  it('with a base, gives the old element back what it showed before the sink wrote there', () => {
    const a = { style: { cursor: 'help' } };
    const b = { style: { cursor: '' } };
    let el = a;
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase({ kind: 'css', css: 'crosshair' });
    el = b;
    sink.setBase({ kind: 'css', css: 'crosshair' });
    expect(a.style.cursor).toBe('help');
    expect(b.style.cursor).toBe('crosshair');
    sink.setOverride({ kind: 'css', css: 'grab' });
    el = a;
    sink.setOverride({ kind: 'css', css: 'move' });
    expect(b.style.cursor).toBe('');
    expect(a.style.cursor).toBe('move');
  });

  it('clears the slots it set on a painted state it stops answering', () => {
    const el = { style: { cursor: '' } };
    const first = createPaintedCursorState();
    const second = createPaintedCursorState();
    first.setPointer(5, 5);
    second.setPointer(5, 5);
    let painted = first;
    const sink = createCursorSink({ element: () => el, painted: () => painted });
    sink.setBase(ring);
    sink.setOverride(ring);
    painted = second;
    sink.setOverride(null);
    expect(first.current()).toBeNull();
    expect(second.current()?.cursor).toEqual(ring);
  });

  it('with no base set, removes an override the element serializes differently from how it was written', () => {
    let value = 'text';
    const el = { style: { get cursor() { return value; }, set cursor(v: string) { value = v.trim().toLowerCase(); } } };
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride({ kind: 'css', css: 'Grab ' });
    expect(el.style.cursor).toBe('grab');
    sink.setOverride({ kind: 'css', css: 'Pointer' });
    sink.setOverride(null);
    expect(el.style.cursor).toBe('text');
  });

  it('with no base set, leaves a painted override it never set', () => {
    const { painted, sink } = harness();
    painted.setOverride(ring);
    sink.setOverride(null);
    expect(painted.current()?.cursor).toEqual(ring);
    let to = painted;
    const other = createPaintedCursorState();
    const moving = createCursorSink({ element: () => undefined, painted: () => to });
    moving.setOverride(null);
    to = other;
    moving.setOverride(null);
    expect(painted.current()?.cursor).toEqual(ring);
  });

  it('with no base set, puts back the painted override its own replaced, unless other code wrote one since', () => {
    const big = { kind: 'painted', glyph: 'rotate', angle: 0, size: 200 } as const;
    const { painted, sink } = harness();
    painted.setOverride(ring);
    sink.setOverride(big);
    expect(painted.current()?.cursor).toEqual(big);
    sink.setOverride({ kind: 'css', css: 'grab' });
    expect(painted.current()).toBeNull();
    sink.setOverride(null);
    painted.setPointer(6, 6);
    expect(painted.current()?.cursor).toEqual(ring);
    sink.setOverride(big);
    painted.setOverride('none');
    sink.setOverride(null);
    expect(painted.getOverride()).toBe('none');
  });
});

it('clears the first painted override from a synchronous subscriber', () => {
  const { el, painted, sink } = harness('help');
  painted.subscribe(() => {
    if (painted.getOverride() !== null) sink.setOverride(null);
  });
  sink.setOverride(ring);
  expect(painted.getOverride()).toBeNull();
  expect(el.style.cursor).toBe('help');
});

describe('a painted target that changes', () => {
  const big = { kind: 'painted', glyph: 'rotate', angle: 0, size: 200 } as const;
  const stores = () => {
    const [a, b, c] = [createPaintedCursorState(), createPaintedCursorState(), createPaintedCursorState()];
    for (const store of [a, b, c]) store.setPointer(5, 5);
    const to = { now: a };
    const sink = createCursorSink({ element: () => undefined, painted: () => to.now });
    return { a, b, c, to, sink };
  };

  it('leaves alone a base the sink never wrote on the old state, though it writes one on the new', () => {
    const { a, b, to, sink } = stores();
    a.setBase(ring);
    sink.setOverride(big);
    to.now = b;
    sink.setBase(big);
    expect(a.getOverride()).toBeNull();
    expect(a.current()?.cursor).toEqual(ring);
    expect(b.current()?.cursor).toEqual(big);
  });

  it.each(['old', 'new'] as const)('follows a retarget made by a subscriber of the %s state', (when) => {
    const { a, b, c, to, sink } = stores();
    sink.setBase(ring);
    sink.setOverride(big);
    let once = true;
    (when === 'old' ? a : b).subscribe(() => {
      if (!once) return;
      once = false;
      to.now = c;
      sink.setBase(ring);
    });
    to.now = b;
    sink.setBase(ring);
    for (const store of [a, b]) expect([store.active(), store.getOverride()]).toEqual([false, null]);
    expect(c.current()?.cursor).toEqual(big);
    sink.setOverride(null);
    expect(c.current()?.cursor).toEqual(ring);
    sink.release!();
    for (const store of [a, b, c]) expect(store.active()).toBe(false);
  });

  it.each(['element', 'painted'] as const)('follows a retarget made by its %s resolver', (resolver) => {
    const surface = () => ({ el: { style: { cursor: '' } }, painted: createPaintedCursorState() });
    const [a, b] = [surface(), surface()];
    let to = a;
    let swap = false;
    const resolve = () => {
      if (!swap) return;
      swap = false;
      to = b;
      sink.setBase(ring);
    };
    const sink = createCursorSink({
      element: () => { const { el } = to; if (resolver === 'element') resolve(); return resolver === 'element' ? to.el : el; },
      painted: () => { const { painted } = to; if (resolver === 'painted') resolve(); return painted; },
    });
    sink.setBase(ring);
    // Its verdicts are cached on both elements, so nothing after the resolvers asks one.
    to = b;
    sink.setBase(ring);
    to = a;
    sink.setBase(ring);
    swap = true;
    sink.setBase(ring);
    expect([a.painted.active(), b.painted.active()]).toEqual([false, true]);
    expect([a.el.style.cursor, b.el.style.cursor]).toEqual(['', 'none']);
  });

  it('comes back to the old state from its own clearing notification, without taking its own override for a prior', () => {
    const { a, b, to, sink } = stores();
    a.setOverride(ring);
    sink.setOverride(big);
    let once = true;
    a.subscribe(() => {
      if (!once) return;
      once = false;
      to.now = a;
      sink.setOverride(big);
    });
    to.now = b;
    sink.setOverride(big);
    expect(a.getOverride()).toEqual(big);
    expect(b.active()).toBe(false);
    sink.setOverride(null);
    expect(a.getOverride()).toEqual(ring);
  });
});

it.each(['clear', 'release', 'swap', 'replace'])('restores inline cursor priority on %s', (operation) => {
  let cursor = 'crosshair';
  let priority = 'important';
  const style = {
    get cursor() { return cursor; },
    set cursor(value: string) { cursor = value; priority = ''; },
    getPropertyPriority: () => priority,
    setProperty: (_name: string, value: string, nextPriority: string) => {
      cursor = value;
      priority = nextPriority;
    },
  };
  let el: { style: { cursor: string } } = { style };
  const sink = createCursorSink({ element: () => el, painted: () => undefined });
  const grab = { kind: 'css', css: 'grab' } as const;
  if (operation === 'release') {
    sink.setBase(grab);
    sink.release!();
  } else {
    sink.setOverride(grab);
    if (operation === 'swap') el = { style: { cursor: '' } };
    if (operation === 'replace') {
      style.setProperty('cursor', 'grab', 'important');
      sink.setOverride({ kind: 'css', css: 'wait' });
    }
    sink.setOverride(null);
  }
  expect(style.cursor).toBe(operation === 'replace' ? 'grab' : 'crosshair');
  expect(priority).toBe('important');
});

describe('a CSS cursor the element refuses', () => {
  const VALID = new Set(['', 'none', 'crosshair', 'grab', 'help', 'default']);
  /** An element that drops an assignment it cannot parse, as a browser's style does. */
  function strict(initial = '') {
    let value = initial;
    let assignments = 0;
    const el = { style: { get cursor() { return value; }, set cursor(v: string) { assignments++; if (VALID.has(v)) value = v; } } };
    return { el, assignments: () => assignments };
  }
  const css = (value: string) => ({ kind: 'css', css: value }) as const;

  it('leaves a painted base drawing under a refused override', () => {
    const { el } = strict();
    const painted = createPaintedCursorState();
    painted.setPointer(5, 5);
    const sink = createCursorSink({ element: () => el, painted: () => painted });
    sink.setBase(ring);
    sink.setOverride(css('grabing'));
    expect(painted.active()).toBe(true);
    expect(el.style.cursor).toBe('none');
  });

  it('shows a CSS base under a refused override, and the good override a refused one replaces gives way to the base', () => {
    const { el } = strict();
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(css('crosshair'));
    sink.setOverride(css('grabing'));
    expect(el.style.cursor).toBe('crosshair');
    sink.setOverride(css('grab'));
    expect(el.style.cursor).toBe('grab');
    sink.setOverride(css('grabing'));
    expect(el.style.cursor).toBe('crosshair');
  });

  it('shows the rest cursor for a refused base, and gives the element back for a refused override with no base', () => {
    const { el } = strict('help');
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(css('grabing'));
    expect(el.style.cursor).toBe('help');
    sink.setBase(css('grabing'), 'default');
    expect(el.style.cursor).toBe('default');
  });

  it('asks a replacement element afresh, whichever way the first one answered', () => {
    const grabless = { style: { cursor: 'help' } };
    let held = 'help';
    Object.defineProperty(grabless.style, 'cursor', { get: () => held, set: (v: string) => { if (v !== 'grab') held = v; } });
    const { el: grabbing } = strict();
    let el: { style: { cursor: string } } = grabless;
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(css('crosshair'));
    sink.setOverride(css('grab'));
    expect(grabless.style.cursor).toBe('crosshair');
    el = grabbing;
    sink.setOverride(css('grab'));
    expect(grabbing.style.cursor).toBe('grab');
    el = grabless;
    sink.setOverride(css('grab'));
    expect(grabless.style.cursor).toBe('crosshair');
  });

  it('draws a painted base under an override the replacement element refuses, though the first took it', () => {
    const { el: first } = strict();
    const replacement = { style: { cursor: '' } };
    let held = '';
    Object.defineProperty(replacement.style, 'cursor', { get: () => held, set: (v: string) => { if (v !== 'grab') held = v; } });
    let el: { style: { cursor: string } } = first;
    const painted = createPaintedCursorState();
    painted.setPointer(5, 5);
    const sink = createCursorSink({ element: () => el, painted: () => painted });
    sink.setBase(ring);
    sink.setOverride(css('grab'));
    expect(painted.active()).toBe(false);
    el = replacement;
    sink.setOverride(css('grab'));
    expect(painted.active()).toBe(true);
    expect(replacement.style.cursor).toBe('none');
  });

  it('removes a cleared override when the rest value is refused, rather than leaving it showing', () => {
    const { el } = strict();
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(null, 'url(cursor.svg)');
    sink.setOverride(css('grab'));
    expect(el.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('');
  });

  it('asks about the rest value only when it would show', () => {
    let value = '';
    const asked: string[] = [];
    const el = { style: { get cursor() { return value; }, set cursor(v: string) { asked.push(v); if (VALID.has(v)) value = v; } } };
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(css('crosshair'), 'help');
    expect(asked).not.toContain('help');
    sink.setBase(null, 'help');
    expect(el.style.cursor).toBe('help');
  });

  it('asks the element about a string once', () => {
    const { el, assignments } = strict();
    const sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase(css('crosshair'));
    const once = assignments();
    sink.setBase(css('crosshair'));
    expect(assignments() - once).toBe(1);
  });
});

describe('a style write that runs host code', () => {
  /** An element that runs `onSet` after each assignment of `cursor`, as a custom element observing its `style` does. */
  function observed(initial: string, onSet: (value: string) => void) {
    let value = initial;
    return { style: { get cursor() { return value; }, set cursor(v: string) { value = v; onSet(v); } } };
  }
  const grab = { kind: 'css', css: 'grab' } as const;

  it('lets a clear from inside the probe stand, with no base', () => {
    let once = true;
    const painted = createPaintedCursorState();
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => painted });
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('help');
    expect(painted.getOverride()).toBeNull();
  });

  it('lets a clear from inside the probe stand, with a base', () => {
    let armed = false;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('', (v) => {
      if (v === 'grab' && armed) { armed = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setBase({ kind: 'css', css: 'crosshair' });
    armed = true;
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('crosshair');
  });

  it('never takes the value a probe was trying for what the element showed', () => {
    let once = true;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; sink!.setOverride({ kind: 'css', css: 'wait' }); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('wait');
    sink.setOverride(null);
    expect(el.style.cursor).toBe('help');
  });

  it('follows an element changed during a probe, and gives the old one back what it showed', () => {
    let once = true;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const b = { style: { cursor: '' } };
    const a = observed('help', (v) => {
      if (v === 'grab' && once) { once = false; el = b; sink!.setOverride(grab); }
    });
    let el: { style: { cursor: string } } = a;
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    expect(a.style.cursor).toBe('help');
    expect(b.style.cursor).toBe('grab');
    sink.setOverride(null);
    expect(b.style.cursor).toBe('');
  });

  it('lets a clear made by the shown write itself put back what the element showed', () => {
    let armed = false;
    let sink: ReturnType<typeof createCursorSink> | undefined;
    const el = observed('help', (v) => {
      if (v === 'grab' && armed) { armed = false; sink!.setOverride(null); }
    });
    sink = createCursorSink({ element: () => el, painted: () => undefined });
    sink.setOverride(grab);
    sink.setOverride(null);
    armed = true;
    sink.setOverride(grab);
    expect(el.style.cursor).toBe('help');
  });
});

describe('overrides from more than one writer on one painted state', () => {
  const big = { kind: 'painted', glyph: 'rotate', angle: 0, size: 200 } as const;
  const grab = { kind: 'css', css: 'grab' } as const;
  const wait = { kind: 'css', css: 'wait' } as const;
  const expected = (c: ResolvedCursor) => (c.kind === 'painted' ? c : 'none');

  it("keeps an override other code set over the sink's CSS one, though it is the same 'none'", () => {
    const { painted, sink } = harness();
    painted.setBase(ring);
    sink.setOverride(grab);
    painted.setOverride('none');
    sink.setOverride(null);
    expect(painted.getOverride()).toBe('none');
    expect(painted.active()).toBe(false);
  });

  it.each([
    ['two CSS', grab, wait],
    ['two painted', big, { ...big, size: 100 } as const],
    ['a CSS then a painted', grab, big],
    ['a painted then a CSS', big, grab],
  ] as const)('with %s overrides, shows the one left whichever clears first, and none once both have', (_, x, y) => {
    for (const firstClear of ['earlier', 'later'] as const) {
      const painted = createPaintedCursorState();
      painted.setPointer(5, 5);
      const a = createCursorSink({ element: () => undefined, painted: () => painted });
      const b = createCursorSink({ element: () => undefined, painted: () => painted });
      a.setOverride(x);
      b.setOverride(y);
      expect(painted.getOverride()).toEqual(expected(y));
      const [first, second, left] = firstClear === 'earlier' ? [a, b, y] : [b, a, x];
      first.setOverride(null);
      expect(painted.getOverride()).toEqual(expected(left));
      second.setOverride(null);
      expect(painted.getOverride()).toBeNull();
    }
  });

  it("keeps a later writer's override showing through a base change and a release, and moves its own up when set again", () => {
    const { painted, sink } = harness();
    sink.setBase(ring);
    sink.setOverride(big);
    const later = { ...big, size: 100 } as const;
    painted.setOverride(later);
    sink.setBase({ ...ring, worldRadius: 20 });
    expect(painted.getOverride()).toEqual(later);
    sink.release!();
    expect(painted.getOverride()).toEqual(later);
    sink.setOverride(big);
    expect(painted.getOverride()).toEqual(big);
    painted.setOverride(null);
    sink.setOverride(null);
    expect(painted.getOverride()).toBeNull();
  });

  it('carries an override held through a base change to a new painted state', () => {
    let painted = createPaintedCursorState();
    const old = painted;
    const sink = createCursorSink({ element: () => undefined, painted: () => painted });
    sink.setOverride(big);
    painted = createPaintedCursorState();
    sink.setBase(ring);
    expect(old.getOverride()).toBeNull();
    expect(painted.getOverride()).toEqual(big);
  });

  it('moves its override up when the write of it is finished by a nested base change', () => {
    const painted = createPaintedCursorState();
    let nest = false;
    const sink = createCursorSink({
      element: () => undefined,
      painted: () => { if (nest) { nest = false; sink.setBase(ring); } return painted; },
    });
    sink.setOverride(big);
    painted.setOverride({ ...big, size: 100 });
    nest = true;
    sink.setOverride(big);
    expect(painted.getOverride()).toEqual(big);
  });
});
