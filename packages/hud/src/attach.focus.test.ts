import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resolveTheme, weaselTheme } from '@weasel-js/theme';
import type { DrawCommand } from '@weasel-js/core/renderer';
import { boundsOfPath, type Path } from '@weasel-js/geom';
import { attachHud } from './attach';
import { stubCanvas } from './canvasApi.fixture';
import { createHud, type Hud } from './hud';
import type { HudKeyEvent, Widget } from './widget';

const IDENTITY_VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const theme = resolveTheme(weaselTheme);

/** A focusable box at `x`, 20px square, recording the keys it is handed. */
function box(id: string, x: number, handles: readonly string[] = [], extra: Partial<Widget> = {}) {
  const keys: HudKeyEvent[] = [];
  const w: Widget = {
    id, bounds: { x, y: 0, width: 20, height: 20 }, hidden: false, focusable: true,
    accessibleName: `${id} box`,
    draw: () => [],
    hitTest: (px, py) => px >= x && px < x + 20 && py >= 0 && py < 20,
    onPointer: () => {},
    onKey: (e) => { keys.push(e); return handles.includes(e.key); },
    dispose: () => {},
    ...extra,
  };
  return { w, keys };
}

function key(el: HTMLElement, k: string, init: KeyboardEventInit = {}, type = 'keydown'): KeyboardEvent {
  const ev = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(ev);
  return ev;
}

function press(el: HTMLElement, x: number, y: number, button = 0): void {
  const ev = new Event('pointerdown', { bubbles: true }) as PointerEvent;
  Object.assign(ev, { clientX: x, clientY: y, pointerId: 1, button });
  el.dispatchEvent(ev);
}

let el: HTMLCanvasElement;
let hud: Hud;
let api: ReturnType<typeof stubCanvas>;
let detach: () => void;

beforeEach(() => {
  el = document.createElement('canvas');
  el.tabIndex = 0;
  document.body.appendChild(el);
  el.focus();
  hud = createHud();
  api = stubCanvas(el, 200, 200);
  detach = attachHud(api, hud, { font: 'sans-serif', theme });
});

afterEach(() => {
  detach();
  el.remove();
});

describe('focus from the pointer', () => {
  it('a press on a focusable widget focuses it, without a ring', () => {
    const a = box('a', 0);
    hud.add(a.w);
    press(el, 5, 5);
    expect(hud.focused).toBe(a.w);
    expect(hud.focusVisible).toBe(false);
  });

  it('tells the widget a press focused it, and tells it nothing of the kind for hud.focus', () => {
    const how = vi.fn();
    const a = box('a', 0, [], { onFocusChange: how });
    hud.add(a.w);
    press(el, 5, 5);
    expect(how).toHaveBeenLastCalledWith(true, { pointer: true });
    hud.focus(null);
    hud.focus(a.w);
    expect(how).toHaveBeenLastCalledWith(true);
  });

  it('leaves a list unscrolled when a press on one of its visible rows focuses it', () => {
    const rowsOf = Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, label: `Row ${i}`, selected: i === 7 }));
    const l = hud.list({ id: 'l', x: 0, y: 0, width: 100, height: 40, rows: rowsOf, selectionMode: 'single', onActivate: () => {} });
    press(el, 5, 5);
    expect(hud.focused).toBe(l);
    expect(l.scrollTop).toBe(0);
    hud.focus(null);
    hud.focus(l);
    expect(l.scrollTop).toBeGreaterThan(0);
  });

  it('a press on empty canvas blurs', () => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.focus(a.w);
    press(el, 150, 150);
    expect(hud.focused).toBeNull();
  });

  it.each([[1, 'middle'], [2, 'secondary']])('a press of button %i, the %s one, leaves focus where it is', (button) => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.add(box('b', 40).w);
    press(el, 45, 5, button);
    expect(hud.focused).toBeNull();
    hud.focus(a.w);
    press(el, 45, 5, button);
    press(el, 150, 150, button);
    expect(hud.focused).toBe(a.w);
  });

  it('a press on a widget that is not focusable blurs', () => {
    const a = box('a', 0);
    const plain = box('plain', 40, [], { focusable: false });
    hud.add(a.w);
    hud.add(plain.w);
    hud.focus(a.w);
    press(el, 45, 5);
    expect(hud.focused).toBeNull();
  });

  it('a press on a widget that lets presses through to the scene blurs', () => {
    const a = box('a', 0);
    const wheel = box('wheel', 40, [], { claims: ['wheel'] });
    hud.add(a.w);
    hud.add(wheel.w);
    hud.focus(a.w);
    press(el, 45, 5);
    expect(hud.focused).toBeNull();
  });

  it('the window losing focus leaves the HUD focused', () => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.focus(a.w);
    el.dispatchEvent(new FocusEvent('blur', { relatedTarget: null }));
    expect(hud.focused).toBe(a.w);
  });

  it('the canvas losing DOM focus blurs the HUD', () => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.focus(a.w);
    el.blur();
    expect(hud.focused).toBeNull();
  });
});

describe('the key arm', () => {
  it('delivers keys to the focused widget', () => {
    const a = box('a', 0, ['Enter']);
    hud.add(a.w);
    hud.focus(a.w);
    key(el, 'Enter', { shiftKey: true });
    key(el, 'Enter', {}, 'keyup');
    expect(a.keys.map((e) => [e.type, e.key, e.shiftKey])).toEqual([
      ['keydown', 'Enter', true],
      ['keyup', 'Enter', false],
    ]);
  });

  it('a handled key is default-prevented, which the canvas key bindings skip', () => {
    const a = box('a', 0, ['Delete']);
    hud.add(a.w);
    hud.focus(a.w);
    expect(key(el, 'Delete').defaultPrevented).toBe(true);
  });

  it('an unhandled key falls through untouched', () => {
    const a = box('a', 0, ['Enter']);
    hud.add(a.w);
    hud.focus(a.w);
    expect(key(el, 'Delete').defaultPrevented).toBe(false);
  });

  it('with nothing focused, no widget hears a key', () => {
    const a = box('a', 0, ['Delete']);
    hud.add(a.w);
    expect(key(el, 'Delete').defaultPrevented).toBe(false);
    expect(a.keys).toEqual([]);
  });

  it('a key on a pointer-focused widget turns its ring on', () => {
    const a = box('a', 0);
    hud.add(a.w);
    press(el, 5, 5);
    key(el, 'x');
    expect(hud.focusVisible).toBe(true);
  });

  it('stops delivering once detached', () => {
    const a = box('a', 0, ['Delete']);
    hud.add(a.w);
    hud.focus(a.w);
    detach();
    detach = () => {};
    expect(key(el, 'Delete').defaultPrevented).toBe(false);
    expect(a.keys).toEqual([]);
  });
});

describe('a HUD the canvas stops painting', () => {
  it('blurs on the next frame', () => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.focus(a.w);
    api.shown = false;
    for (const [frame] of vi.mocked(api.subscribeFrame).mock.calls) frame(0);
    expect(hud.focused).toBeNull();
  });
});

describe('a press another layer over the HUD takes', () => {
  it('focuses nothing under it', () => {
    hud.add(box('a', 0).w);
    api.registerLayer({ id: 'over', label: 'Over', draw: () => [], hitTest: () => ({ initialScratch: {} }) });
    press(el, 5, 5);
    expect(hud.focused).toBeNull();
  });
});

describe('detaching', () => {
  it('leaves nothing focused, whatever hears the blur, and lets the HUD take focus again after', () => {
    const a = box('a', 0), b = box('b', 40);
    hud.add(a.w);
    hud.add(b.w);
    hud.focus(a.w);
    const took: unknown[] = [];
    const off = hud.subscribeFocus((w) => { if (w === null) took.push(hud.focus(b.w), hud.moveFocus('next')); });
    detach();
    expect(took).toEqual([false, null]);
    expect(hud.focused).toBeNull();
    off();
    expect(hud.focus(b.w)).toBe(true);
  });
});

describe('Tab', () => {
  it('walks the tab order and leaves the canvas past the end', () => {
    const a = box('a', 0);
    const b = box('b', 40);
    hud.add(a.w);
    hud.add(b.w);
    expect(key(el, 'Tab').defaultPrevented).toBe(true);
    expect(hud.focused).toBe(a.w);
    expect(hud.focusVisible).toBe(true);
    expect(key(el, 'Tab').defaultPrevented).toBe(true);
    expect(hud.focused).toBe(b.w);
    // Not prevented: the browser moves focus on to the next element.
    expect(key(el, 'Tab').defaultPrevented).toBe(false);
    expect(hud.focused).toBeNull();
  });

  it('Shift+Tab walks back to the canvas itself, then leaves', () => {
    const a = box('a', 0);
    const b = box('b', 40);
    hud.add(a.w);
    hud.add(b.w);
    hud.focus(b.w);
    expect(key(el, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(hud.focused).toBe(a.w);
    expect(key(el, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(hud.focused).toBeNull();
    expect(key(el, 'Tab', { shiftKey: true }).defaultPrevented).toBe(false);
  });

  describe.each([['before', false], ['after', true]])('when the focused widget is hidden, %s a frame notices', (_when, frame) => {
    const row = () => {
      const [a, b, c] = [box('a', 0), box('b', 40), box('c', 80)];
      for (const x of [a, b, c]) hud.add(x.w);
      hud.focus(b.w);
      (b.w as { hidden: boolean }).hidden = true;
      if (frame) for (const [fn] of vi.mocked(api.subscribeFrame).mock.calls) fn(0);
      return { a: a.w, b: b.w, c: c.w };
    };

    it('goes on from its place', () => {
      const { c } = row();
      expect(key(el, 'Tab').defaultPrevented).toBe(true);
      expect(hud.focused).toBe(c);
    });

    it('goes back from its place too', () => {
      const { a } = row();
      expect(key(el, 'Tab', { shiftKey: true }).defaultPrevented).toBe(true);
      expect(hud.focused).toBe(a);
    });

    it('starts over once the canvas has lost DOM focus', () => {
      const { a } = row();
      el.blur();
      el.focus();
      key(el, 'Tab');
      expect(hud.focused).toBe(a);
    });

    it('starts over once a press has landed elsewhere', () => {
      const { a } = row();
      press(el, 150, 150);
      key(el, 'Tab');
      expect(hud.focused).toBe(a);
    });
  });

  it('leaves the canvas when what Tab reached gives focus up at once', () => {
    const a = box('a', 0);
    hud.add(a.w);
    hud.subscribeFocus((w) => { if (w === a.w) hud.focus(null); });
    expect(key(el, 'Tab').defaultPrevented).toBe(false);
  });

  it('a widget that handles Tab keeps it', () => {
    const a = box('a', 0, ['Tab']);
    const b = box('b', 40);
    hud.add(a.w);
    hud.add(b.w);
    hud.focus(a.w);
    key(el, 'Tab');
    expect(hud.focused).toBe(a.w);
  });

  it('Tab with a command modifier is not focus navigation', () => {
    hud.add(box('a', 0).w);
    expect(key(el, 'Tab', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(hud.focused).toBeNull();
  });

  it('with no focusable widgets, Tab is the browser\'s', () => {
    expect(key(el, 'Tab').defaultPrevented).toBe(false);
  });
});

describe('focus ring', () => {
  const draw = (): DrawCommand[] => api._layer!.draw(null, IDENTITY_VIEW, { width: 200, height: 200, dpr: 1 }) as DrawCommand[];
  const ringColor = theme['--wzl-focus-ring'];
  const rings = () => draw().filter((c) =>
    c.kind === 'path' && c.stroke?.paint?.kind === 'solid' && c.stroke.paint.color === ringColor);

  it('paints around the focused widget in the focus-ring token when visible', () => {
    const a = box('a', 40);
    hud.add(a.w);
    hud.focus(a.w, { visible: true });
    const found = rings();
    expect(found).toHaveLength(1);
    const path = (found[0] as { path: { kind: string; x: number; y: number; width: number; height: number } }).path;
    expect(path.kind).toBe('rect');
    // Outset from the bounds so it does not cover the widget's own edge.
    expect(path.x).toBeLessThan(40);
    expect(path.x + path.width).toBeGreaterThan(60);
  });

  it('rings a round widget with the circle inscribed in its bounds, and clips its content to one', () => {
    const a = box('a', 0, [], {
      bounds: { x: 0, y: 0, width: 100, height: 60 }, shape: 'round',
      contentRect: { x: 0, y: 0, width: 100, height: 60 },
      content: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 100, height: 60 } }],
    });
    hud.add(a.w);
    hud.focus(a.w, { visible: true });
    const ring = boundsOfPath((rings()[0] as { path: Path }).path);
    expect(ring.x).toBeGreaterThan(15);
    expect(ring.x + ring.width).toBeLessThan(85);
    const clip = boundsOfPath((draw()[0] as { clip: Path }).clip);
    expect(clip).toMatchObject({ x: 20, y: 0, width: 60, height: 60 });
  });

  it('paints nothing for pointer focus, or with nothing focused', () => {
    const a = box('a', 40);
    hud.add(a.w);
    expect(rings()).toHaveLength(0);
    hud.focus(a.w, { visible: false });
    expect(rings()).toHaveLength(0);
  });

  it('paints nothing around a widget that declines it, even after a key', () => {
    const a = box('a', 40, [], { focusRing: false });
    hud.add(a.w);
    hud.focus(a.w);
    key(el, 'x');
    expect(hud.focusVisible).toBe(true);
    expect(rings()).toHaveLength(0);
  });

  it('paints above every widget frame', () => {
    const a = box('a', 0, [], {
      draw: () => [{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 20, height: 20 }, fill: { paint: { kind: 'solid', color: '#123456' } } }],
    });
    hud.add(a.w);
    hud.add(box('b', 10, [], {
      draw: () => [{ kind: 'path', path: { kind: 'rect', x: 10, y: 0, width: 20, height: 20 }, fill: { paint: { kind: 'solid', color: '#654321' } } }],
    }).w);
    hud.focus(a.w, { visible: true });
    const cmds = draw();
    const last = cmds[cmds.length - 1] as { stroke?: { paint: { color: string } } };
    expect(last.stroke?.paint.color).toBe(ringColor);
  });
});

describe('assistive tech', () => {
  const region = () => document.querySelector('[aria-live]');

  it('announces the focused widget through a polite live region', () => {
    const a = box('a', 0);
    hud.add(a.w);
    expect(region()?.getAttribute('aria-live')).toBe('polite');
    hud.focus(a.w);
    expect(region()?.textContent).toBe('a box');
    hud.focus(null);
    expect(region()?.textContent).toBe('');
  });

  it('announces a widget focused before the HUD was attached, ahead of any frame', () => {
    detach();
    const a = box('a', 0);
    hud.add(a.w);
    hud.focus(a.w);
    detach = attachHud(api, hud, { font: 'sans-serif', theme });
    expect(hud.focused).toBe(a.w);
    expect(region()?.textContent).toBe('a box');
  });

  it('announces the focused widget again when its name changes', () => {
    const play = hud.button({ id: 'play', x: 0, y: 0, width: 20, height: 20, label: 'Play' });
    hud.focus(play);
    expect(region()?.textContent).toBe('Play');
    play.setLabel('Pause');
    for (const [frame] of vi.mocked(api.subscribeFrame).mock.calls) frame(0);
    expect(region()?.textContent).toBe('Pause');
  });

  it('removes the region on detach', () => {
    detach();
    detach = () => {};
    expect(region()).toBeNull();
  });
});

describe('attachment ownership', () => {
  it('leaves no layer, region, or bound host when reading initial accessibility fails', () => {
    const other = createHud();
    const canvas = stubCanvas(el);
    const w = box('broken', 0, [], {
      accessibleTree: { read: () => { throw new Error('read failed'); }, subscribe: () => () => {} },
    }).w;
    other.add(w);
    other.focus(w);
    const regions = document.querySelectorAll('[data-weasel-hud="focus"]').length;
    expect(() => attachHud(canvas, other, { font: 'sans-serif' })).toThrow('read failed');
    expect(canvas._layer).toBeUndefined();
    expect(other.attached).toBe(false);
    expect(document.querySelectorAll('[data-weasel-hud="focus"]')).toHaveLength(regions);
  });

  it('reserves the host while the initial focus is being cleared', () => {
    const other = createHud();
    const hidden = stubCanvas(el);
    hidden.shown = false;
    const replacement = stubCanvas();
    let rebound = false;
    const w = box('focused', 0, [], {
      onFocusChange(focused) {
        if (focused) return;
        try {
          attachHud(replacement, other, { font: 'sans-serif' });
          rebound = true;
        } catch {
          // The first attachment still owns the HUD during this callback.
        }
      },
    }).w;
    other.add(w);
    other.focus(w);
    const end = attachHud(hidden, other, { font: 'sans-serif' });
    try {
      expect(rebound).toBe(false);
      expect(replacement._layer).toBeUndefined();
    } finally {
      end();
    }
  });

  it('cannot unbind the new host through an old detach function', () => {
    const next = stubCanvas();
    hud.unbind();
    const end = attachHud(next, hud, { font: 'sans-serif' });
    try {
      detach();
      expect(hud.attached).toBe(true);
      expect(next._layer).toBeDefined();
    } finally {
      end();
    }
  });
});

it('does not give focus to a widget while its layer is excluded', () => {
  const a = box('a', 0);
  hud.add(a.w);
  api.shown = false;
  expect(hud.focus(a.w)).toBe(false);
  expect(hud.moveFocus('next')).toBeNull();
  expect(hud.focused).toBeNull();
});

it('does not let a disposed widget claim the press above a live widget', () => {
  const a = box('live', 0);
  const b = box('disposed', 0, [], { disposed: true });
  hud.add(a.w);
  hud.add(b.w);
  press(el, 5, 5);
  expect(hud.focused).toBe(a.w);
});

it('uses the pointer claimant cursor beneath a wheel-only widget', () => {
  hud.add(box('pointer', 0, [], { cursorAt: () => 'pointer' }).w);
  hud.add(box('wheel', 0, [], { claims: ['wheel'] }).w);
  expect(api.hitTestExtras(5, 5)?.hit.cursor).toBe('pointer');
});

it('keeps the default canvas role until its last HUD detaches', () => {
  const second = attachHud(api, createHud(), { font: 'sans-serif' });
  try {
    expect(el.getAttribute('role')).toBe('application');
    detach();
    expect(el.getAttribute('role')).toBe('application');
  } finally {
    second();
  }
  expect(el.hasAttribute('role')).toBe(false);
});

it('releases the layer and host when a hovered widget throws on leave', () => {
  const w = box('hovered', 0, [], {
    onPointer: (event) => { if (event.type === 'hoverleave') throw new Error('leave failed'); },
  }).w;
  hud.add(w);
  api._layer?.onUncapturedMove?.(5, 5, new Event('pointermove') as PointerEvent, IDENTITY_VIEW, { width: 200, height: 200 });
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    detach();
    expect(log).toHaveBeenCalledWith('weasel-hud: cleanup threw', expect.any(Error));
    expect(api._layer).toBeUndefined();
    expect(hud.attached).toBe(false);
  } finally {
    log.mockRestore();
  }
});

it('releases the binding when a focused widget throws on blur', () => {
  const w = box('focused', 0, [], {
    onFocusChange: (focused) => { if (!focused) throw new Error('blur failed'); },
  }).w;
  hud.add(w);
  hud.focus(w);
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    hud.unbind();
    expect(log).toHaveBeenCalledWith('weasel-hud: widget.onFocusChange threw', expect.any(Error));
    expect(api._layer).toBeUndefined();
    expect(hud.attached).toBe(false);
  } finally {
    log.mockRestore();
  }
});

it('moves the focus mirror on a frame even if the widget tree did not change', () => {
  const w = box('mirror', 0, [], {
    accessibleTree: {
      read: () => ({ key: 'list', role: 'listbox' }),
      subscribe: () => () => {},
    },
  }).w;
  hud.add(w);
  hud.focus(w);
  const id = el.getAttribute('aria-owns')!;
  const mirror = document.getElementById(id);
  const host = document.body.appendChild(document.createElement('div'));
  const shadow = host.attachShadow({ mode: 'open' });
  try {
    shadow.appendChild(el);
    vi.mocked(api.subscribeFrame).mock.calls[0]![0](0);
    expect(mirror).not.toBeNull();
    expect(shadow.getElementById(id)).toBe(mirror);
  } finally {
    host.remove();
  }
});
