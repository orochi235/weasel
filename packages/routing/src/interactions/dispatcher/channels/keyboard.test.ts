import { describe, expect, it } from 'vitest';
import type { DispatchCore } from '../dispatchCore';
import type { KeyReach } from '../contract/dispatcherApi';
import type { InputEvent } from '../routes/matcher';
import { keyHeldGestureId } from '../surface/gestureIds';
import { keyboardInput } from './keyboard';
import { joinSurface, passOn } from './keyPeers';

interface Call { ev: InputEvent; reach: KeyReach | undefined }

/** A keyboard channel over a stand-in core whose dispatcher takes what `takes` accepts. */
function channel(opts: {
  held?: boolean; over?: boolean; page?: boolean; takes?: (ev: InputEvent) => boolean; core?: Partial<DispatchCore>;
} = {}) {
  const inFlight = new Map<string, unknown>();
  const on = { inFlight: () => inFlight };
  const calls: Call[] = [];
  const dispatch = (ev: InputEvent, _on: unknown, reach?: KeyReach): 'handled' | 'unhandled' => {
    calls.push({ ev, reach });
    if (ev.kind === 'keyHeld') {
      const id = keyHeldGestureId(ev.key, ev.code);
      if (ev.phase === 'up') return inFlight.delete(id) ? 'handled' : 'unhandled';
      if (inFlight.has(id)) return 'handled';
    }
    if (!opts.takes?.(ev)) return 'unhandled';
    if (ev.kind === 'keyHeld') inFlight.set(keyHeldGestureId(ev.key, ev.code), {});
    return 'handled';
  };
  const core = {
    dispatch, dispatcherNow: () => on, holdsKeys: () => opts.held ?? true, pointerOver: () => opts.over ?? false,
    canvas: null, batch: <T>(fn: () => T) => fn(), keymaps: () => undefined, ctxNow: () => ({ apple: true }),
    routedView: () => null, setRoutedView: () => {}, routeAt: () => {},
    saveRoute: () => ({ id: opts.core?.routedView?.() ?? null, dispatcher: on }),
    restoreRoute: ({ id }: { id: string | null }) => { opts.core?.setRoutedView?.(id); return true; },
    ...opts.core,
  } as unknown as DispatchCore;
  return { input: keyboardInput(core, { page: opts.page ?? false }), calls, inFlight };
}

const keydown = (init: KeyboardEventInit) => new KeyboardEvent('keydown', { cancelable: true, ...init });
const SPACE = { key: ' ', code: 'Space' };
const holdsSpace = (ev: InputEvent) => ev.kind === 'keyHeld' && ev.code === 'Space';

describe('keyboardInput', () => {
  it('uses the last pointer identity when routing a key under a captured pointer', () => {
    const routes: (number | null)[] = [];
    const { input } = channel({ over: true, core: { routeAt: (id) => { routes.push(id); } } });
    input.at(new PointerEvent('pointermove', { pointerId: 7, clientX: 120 }));
    routes.length = 0;
    input.onKeyDown(keydown({ key: 'q' }));
    expect(routes).toEqual([7]);
  });

  it('hands a key pressed in a text field to only `inFields` bindings when the pointer arrives with it held', () => {
    const field = document.body.appendChild(document.createElement('input'));
    const { input, calls } = channel({ held: false, over: false, takes: () => true });
    field.addEventListener('keydown', input.onKeyDown);
    field.dispatchEvent(keydown({ key: 'F8', code: 'F8', bubbles: true }));
    field.remove();
    expect(calls).toEqual([]);
    input.arrive(new PointerEvent('pointerenter'));
    expect(calls).toEqual([expect.objectContaining({ ev: expect.objectContaining({ kind: 'keyHeld', key: 'F8' }), reach: expect.objectContaining({ field: true }) })]);
  });

  it('leaves a character AltGr typed in a text field to the field', () => {
    const field = document.body.appendChild(document.createElement('input'));
    const { input, calls } = channel({ takes: () => true });
    field.addEventListener('keydown', input.onKeyDown);
    const e = keydown({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, bubbles: true });
    Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
    field.dispatchEvent(e);
    field.remove();
    expect(calls).toEqual([]);
    expect(e.defaultPrevented).toBe(false);
  });

  it('offers a field a Ctrl+Alt letter chord whatever key the layout puts the letter on', () => {
    const field = document.body.appendChild(document.createElement('input'));
    const { input, calls } = channel({ takes: () => true });
    field.addEventListener('keydown', input.onKeyDown);
    // French AZERTY on Firefox for Windows: A sits where US Q does, and AltGraph is reported for a plain Ctrl+Alt.
    const e = keydown({ key: 'a', code: 'KeyQ', ctrlKey: true, altKey: true, bubbles: true });
    Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
    field.dispatchEvent(e);
    field.remove();
    expect(calls.map((c) => c.ev)).toContainEqual(expect.objectContaining({ kind: 'key', key: 'a', ctrlKey: true, altKey: true }));
    expect(e.defaultPrevented).toBe(true);
  });

  it('offers its `over` bindings an AltGr chord as reported though a keymap is open here, which they bypass', () => {
    const stack = { innermost: () => ({ id: 'm' }), open: () => [{ id: 'm' }], holdOpened: () => false, release: () => {} };
    const ctrlAlt = (ev: InputEvent) => ev.kind === 'key' && ev.ctrlKey === true && ev.altKey === true;
    const { input, calls } = channel({ held: false, over: true, takes: ctrlAlt, core: { keymaps: () => stack } as never });
    const e = keydown({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true });
    Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
    input.onKeyDown(e);
    expect(calls.map((c) => c.ev)).toContainEqual(expect.objectContaining({ kind: 'key', key: '@', ctrlKey: true, altKey: true }));
    expect(e.defaultPrevented).toBe(true);
  });

  it('asks its `over` bindings once when a peer hands on a keystroke its own listener already offered them', () => {
    const { input, calls } = channel({ held: false, over: true });
    const e = keydown({ key: 'a', code: 'KeyA' });
    input.onKeyDown(e);
    input.take(e);
    expect(calls.filter((c) => c.reach?.over)).toHaveLength(2);
    expect(calls.filter((c) => c.reach?.held)).toHaveLength(2);
  });

  it('presses a held key again on autorepeat once something other than its keyup ended its gesture', () => {
    const { input, calls, inFlight } = channel({ takes: holdsSpace });
    input.onKeyDown(keydown(SPACE));
    inFlight.clear();
    const before = calls.length;
    input.onKeyDown(keydown({ ...SPACE, repeat: true }));
    expect(calls.length).toBeGreaterThan(before);
    expect(inFlight.has(keyHeldGestureId(' ', 'Space'))).toBe(true);
  });

  it('releases a key pressed before Cmd when Cmd comes up, as its own keyup may never arrive', () => {
    const { input, inFlight } = channel({ takes: holdsSpace });
    input.onKeyDown(keydown(SPACE));
    input.onKeyDown(keydown({ key: 'Meta', code: 'MetaLeft', metaKey: true }));
    input.onKeyUp(new KeyboardEvent('keyup', { key: 'Meta', code: 'MetaLeft' }));
    expect(inFlight.size).toBe(0);
  });

  it('keeps that key held while the other Cmd key is still down', () => {
    const { input, inFlight } = channel({ takes: holdsSpace });
    input.onKeyDown(keydown({ key: 'Meta', code: 'MetaLeft', metaKey: true }));
    input.onKeyDown(keydown({ key: 'Meta', code: 'MetaRight', metaKey: true }));
    input.onKeyDown(keydown({ ...SPACE, metaKey: true }));
    input.onKeyUp(new KeyboardEvent('keyup', { key: 'Meta', code: 'MetaLeft', metaKey: true }));
    expect(inFlight.size).toBe(1);
    input.onKeyUp(new KeyboardEvent('keyup', { key: 'Meta', code: 'MetaRight' }));
    expect(inFlight.size).toBe(0);
  });
});

describe('keyboardInput replaying a key as the pointer arrives', () => {
  it('leaves a key a focused widget handled, so the pointer arriving does not press it on the canvas', () => {
    const { input, calls } = channel({ held: false, over: false, takes: holdsSpace });
    const e = keydown(SPACE);
    e.preventDefault();
    input.onKeyDown(e);
    input.arrive(new PointerEvent('pointerenter'));
    expect(calls).toEqual([]);
  });

  it('presses a key another surface\'s dispatcher took when the pointer arrives', () => {
    const other = channel({ held: true, takes: holdsSpace });
    const { input, calls } = channel({ held: false, over: false, takes: holdsSpace });
    const e = keydown(SPACE);
    other.input.onKeyDown(e);
    input.onKeyDown(e);
    input.arrive(new PointerEvent('pointerenter'));
    expect(calls.map((c) => c.ev)).toContainEqual(expect.objectContaining({ kind: 'keyHeld', code: 'Space', phase: 'down' }));
  });
});

describe('keyboardInput recording a key down', () => {
  const arrivesAs = (input: ReturnType<typeof channel>['input'], calls: Call[]) => {
    calls.length = 0;
    input.arrive(new PointerEvent('pointerenter'));
    return calls.map((c) => c.ev.kind === 'keyHeld' && c.ev.key);
  };

  it('replays the key as it went down though an autorepeat has since reported it without Shift', () => {
    const { input, calls } = channel({ held: false });
    input.onKeyDown(keydown({ key: 'A', code: 'KeyA', shiftKey: true }));
    input.onKeyDown(keydown({ key: 'a', code: 'KeyA', repeat: true }));
    expect(arrivesAs(input, calls)).toEqual(['A']);
  });

  it('replays the later press of a key whose keyup never came', () => {
    const { input, calls } = channel({ held: false });
    input.onKeyDown(keydown({ key: 'A', code: 'KeyA', shiftKey: true }));
    input.onKeyDown(keydown({ key: 'a', code: 'KeyA' }));
    expect(arrivesAs(input, calls)).toEqual(['a']);
  });
});

describe('keyboardInput in page mode, handed a keystroke by a peer listening while capturing', () => {
  /** A page-mode peer and then one hearing keys on window, passed each keydown by a window capture listener, as a
   *  `keyboard: 'first'` holder does. The calls each heard, the page peer taking keys as `takes` says. */
  function peers({ widgetPrevents = false, takes = true, leaves = false } = {}) {
    const surface = document.createElement('div');
    const { input, calls } = channel({ held: false, page: true, takes: () => takes });
    const later = channel({ held: false, takes: () => true });
    const leave = joinSurface(surface, { key: input.take, keyPhase: 'page' });
    const leaveLater = joinSurface(surface, { key: later.input.take });
    const widget = document.body.appendChild(document.createElement('button'));
    if (widgetPrevents) widget.addEventListener('keydown', (e) => { e.preventDefault(); });
    if (leaves) widget.addEventListener('keydown', leave);
    const handOn = (e: KeyboardEvent) => { passOn(surface, 'key', undefined, e); };
    window.addEventListener('keydown', handOn, true);
    document.addEventListener('keydown', input.onKeyDown);
    widget.dispatchEvent(keydown({ key: 'Escape', code: 'Escape', bubbles: true }));
    window.removeEventListener('keydown', handOn, true);
    document.removeEventListener('keydown', input.onKeyDown);
    widget.remove();
    leave();
    leaveLater();
    return { page: calls, later: later.calls };
  }

  it('lets the widget prevent a key before a window-bubble peer acts', () => {
    const surface = document.createElement('div');
    const widget = document.body.appendChild(document.createElement('button'));
    const { input, calls } = channel({ held: false, takes: () => true });
    const leave = joinSurface(surface, { key: input.take });
    const pass = (e: KeyboardEvent) => { passOn(surface, 'key', undefined, e); };
    window.addEventListener('keydown', pass, true);
    widget.addEventListener('keydown', (e) => { e.preventDefault(); });
    try {
      widget.dispatchEvent(keydown({ key: 'a', bubbles: true }));
      expect(calls).toEqual([]);
    } finally {
      window.removeEventListener('keydown', pass, true);
      widget.remove();
      leave();
    }
  });

  it('rechecks ownership after a widget opens a modal during keydown', () => {
    const surface = document.createElement('div');
    const dialog = document.body.appendChild(document.createElement('div'));
    dialog.setAttribute('role', 'dialog');
    const widget = dialog.appendChild(document.createElement('button'));
    const { input, calls } = channel({ held: false, page: true, core: { canvas: surface }, takes: () => true });
    const leave = joinSurface(surface, { key: input.take });
    const pass = (e: KeyboardEvent) => { passOn(surface, 'key', undefined, e); };
    window.addEventListener('keydown', pass, true);
    widget.addEventListener('keydown', () => { dialog.setAttribute('aria-modal', 'true'); });
    try {
      widget.dispatchEvent(keydown({ key: 'a', bubbles: true }));
      expect(calls).toEqual([]);
    } finally {
      window.removeEventListener('keydown', pass, true);
      dialog.remove();
      leave();
    }
  });

  it('leaves a keystroke the focused widget prevented', () => {
    expect(peers({ widgetPrevents: true })).toEqual({ page: [], later: [] });
  });

  it('takes the keystroke once the focused widget has had it', () => {
    expect(peers().page.map((c) => c.reach?.held)).toContain(true);
  });

  it('keeps a keystroke it takes from a peer that joined after it', () => {
    expect(peers().later).toEqual([]);
  });

  it('leaves one it declines, or cannot hear once off the surface, to the peer after it', () => {
    expect(peers({ takes: false }).later).not.toEqual([]);
    const left = peers({ leaves: true });
    expect(left.page).toEqual([]);
    expect(left.later).not.toEqual([]);
  });
});

describe('keyboardInput routing an `over` key', () => {
  it('resolves it under the pointer\'s last position, not the view a timer or another pointer routed to since', () => {
    let routed: string | null = null;
    const views: (string | null)[] = [];
    const { input, calls } = channel({
      held: false, over: true,
      core: {
        routeAt: (_id, x) => { routed = x < 100 ? 'A' : 'B'; },
        routedView: () => routed,
        setRoutedView: (id) => { routed = id; },
      },
      takes: () => { views.push(routed); return false; },
    });
    input.at(new PointerEvent('pointermove', { clientX: 10 }));
    routed = 'B';
    input.onKeyDown(keydown({ key: 'a', code: 'KeyA' }));
    expect(calls.length).toBeGreaterThan(0);
    expect(views.every((v) => v === 'A')).toBe(true);
    expect(routed).toBe('B');
  });

  it.each([['before', true], ['after', false]])(
    'resolves a key a peer hands on there too, %s this channel\'s own listener hears it', (_when, first) => {
      let routed: string | null = 'left';
      const heldIn: (string | null)[] = [];
      const { input } = channel({
        held: false, over: true,
        core: {
          routeAt: () => { routed = 'right'; }, routedView: () => routed, setRoutedView: (id) => { routed = id; },
          dispatch: (_ev, _on, reach) => { if (reach?.held) heldIn.push(routed); return 'unhandled'; },
        },
      });
      const e = keydown({ key: 'a', code: 'KeyA' });
      input.at(new PointerEvent('pointermove'));
      routed = 'left';
      if (first) input.take(e);
      input.onKeyDown(e);
      if (!first) input.take(e);
      expect(heldIn).toEqual(['right', 'right']);
    });
});

it.each([true, false])('preserves or releases the live hold in the first view (repeat: %s)', (repeat) => {
  const id = keyHeldGestureId(' ', 'Space');
  const first = { inFlight: () => firstHeld, explain: () => ({ outcome: 'unhandled' }) };
  const second = { inFlight: () => secondHeld };
  const firstHeld = new Map<string, unknown>();
  const secondHeld = new Map<string, unknown>();
  let view = 'first';
  const { input } = channel({
    over: true,
    core: {
      saveRoute: () => ({ id: view, dispatcher: view === 'first' ? first : second }),
      dispatcherNow: () => view === 'first' ? first : second,
      routedView: () => view,
      setRoutedView: (next: string) => { view = next; },
      restoreRoute: (route: { id: string }) => { view = route.id; return true; },
      dispatch: (ev: InputEvent, on: unknown) => {
        if (ev.kind !== 'keyHeld') return 'unhandled';
        const active = on === first ? firstHeld : secondHeld;
        if (ev.phase === 'up') active.delete(id);
        else active.set(id, {});
        return 'handled';
      },
    } as unknown as Partial<DispatchCore>,
  });
  input.onKeyDown(keydown(SPACE));
  expect(firstHeld.has(id)).toBe(true);
  view = 'second';
  input.onKeyDown(keydown({ ...SPACE, repeat }));
  expect([firstHeld.has(id), secondHeld.has(id)]).toEqual([repeat, !repeat]);
  input.onKeyUp(new KeyboardEvent('keyup', SPACE));
  expect(firstHeld.size + secondHeld.size).toBe(0);
});
