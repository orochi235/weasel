import { afterEach, describe, it, expect, onTestFinished, vi } from 'vitest';
import { DOUBLE_CLICK_MAX_MS, DRAG_THRESHOLD_PX, key } from '@weasel-js/gestures';
import { MENU_AFTER_RELEASE_MS } from '../interactions/dispatcher/channels/nativeMenus';
import { captureGesture } from './captureGesture';

const fire = (type: string, init: PointerEventInit = {}): PointerEvent => {
  const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', ...init });
  window.dispatchEvent(e);
  return e;
};

/** A press and release at one point, with the DOM click the browser follows it with. */
const clickAt = (x: number, y: number, mods: PointerEventInit = {}): void => {
  fire('pointerdown', { clientX: x, clientY: y, ...mods });
  fire('pointerup', { clientX: x, clientY: y, ...mods });
  fire('click', { clientX: x, clientY: y, ...mods });
};

// A settled capture goes on taking what follows its last release, so let that end before the next test's input.
afterEach(async () => {
  if (vi.isFakeTimers()) vi.runOnlyPendingTimers();
  vi.useRealTimers();
  await new Promise((r) => setTimeout(r, 0));
});

describe('captureGesture', () => {
  it('captures a click, with Cmd as Mod on an Apple platform', async () => {
    const got = captureGesture(window, { kinds: ['click', 'drag'], apple: true });
    clickAt(10, 10, { metaKey: true, shiftKey: true });
    expect(await got).toEqual({ kind: 'click', mods: { mod: true, shift: true } });
  });

  it('captures a drag once the press travels past the drag threshold, on its release', async () => {
    const got = captureGesture(window, { kinds: ['click', 'drag'], apple: false });
    fire('pointerdown', { clientX: 0, clientY: 0, ctrlKey: true });
    fire('pointermove', { clientX: DRAG_THRESHOLD_PX + 1, clientY: 0, ctrlKey: true });
    fire('pointerup', { clientX: 30, clientY: 0 });
    expect(await got).toEqual({ kind: 'drag', mods: { mod: true } });
  });

  it('reads a press that stays under the drag threshold as a click', async () => {
    const got = captureGesture(window, { kinds: ['click', 'drag'] });
    fire('pointerdown', { clientX: 0, clientY: 0 });
    fire('pointermove', { clientX: DRAG_THRESHOLD_PX - 1, clientY: 0 });
    fire('pointerup', { clientX: DRAG_THRESHOLD_PX - 1, clientY: 0 });
    expect(await got).toEqual({ kind: 'click' });
  });

  it('waits past a kind it was not asked for', async () => {
    const got = captureGesture(window, { kinds: ['drag'] });
    clickAt(5, 5);
    fire('pointerdown', { clientX: 0, clientY: 0 });
    fire('pointermove', { clientX: 20, clientY: 20 });
    fire('pointerup', { clientX: 20, clientY: 20 });
    expect(await got).toEqual({ kind: 'drag' });
  });

  it('holds a click back for a double click when it takes both', async () => {
    vi.useFakeTimers();
    const single = captureGesture(window, { kinds: ['click', 'doubleClick'] });
    let settled = false;
    void single.then(() => { settled = true; });
    clickAt(10, 10);
    await Promise.resolve();
    expect(settled).toBe(false);
    vi.advanceTimersByTime(DOUBLE_CLICK_MAX_MS + 1);
    expect(await single).toEqual({ kind: 'click' });

    const double = captureGesture(window, { kinds: ['click', 'doubleClick'] });
    clickAt(10, 10, { altKey: true });
    clickAt(11, 10, { altKey: true });
    expect(await double).toEqual({ kind: 'doubleClick', mods: { alt: true } });
    vi.runOnlyPendingTimers();
  });

  it('holds a click back for the whole of a double-click gap longer than one timer holds', async () => {
    vi.useFakeTimers();
    const single = captureGesture(window, { kinds: ['click', 'doubleClick'], doubleClickMs: 2 ** 31 });
    let settled = false;
    void single.then(() => { settled = true; });
    clickAt(10, 10);
    vi.advanceTimersByTime(1);
    await Promise.resolve();
    expect(settled).toBe(false);
    vi.advanceTimersByTime(2 ** 31);
    expect(await single).toEqual({ kind: 'click' });
    vi.runOnlyPendingTimers();
  });

  it('settles on a click held back for a double click when a key comes in the window', async () => {
    const got = captureGesture(window, { kinds: ['key', 'click', 'doubleClick'] });
    clickAt(10, 10);
    const k = new KeyboardEvent('keydown', { key: 'a', cancelable: true });
    window.dispatchEvent(k);
    expect(await got).toEqual({ kind: 'click' });
    expect(k.defaultPrevented).toBe(false);
  });

  it('settles on the first of two clicks too far apart to make a double click', async () => {
    const got = captureGesture(window, { kinds: ['click', 'doubleClick'] });
    clickAt(10, 10);
    clickAt(300, 10, { shiftKey: true });
    expect(await got).toEqual({ kind: 'click' });
  });

  it('settles on a click held back for a double click when a drag or a context menu follows in the window', async () => {
    const dragged = captureGesture(window, { kinds: ['click', 'doubleClick', 'drag'] });
    clickAt(10, 10);
    fire('pointerdown', { clientX: 10, clientY: 10, shiftKey: true });
    fire('pointermove', { clientX: 40, clientY: 10, shiftKey: true });
    fire('pointerup', { clientX: 40, clientY: 10, shiftKey: true });
    expect(await dragged).toEqual({ kind: 'click' });

    const menu = captureGesture(window, { kinds: ['click', 'doubleClick', 'contextMenu'] });
    clickAt(10, 10);
    fire('contextmenu', { button: 0 });
    expect(await menu).toEqual({ kind: 'click' });

    const secondary = captureGesture(window, { kinds: ['click', 'doubleClick', 'contextMenu'] });
    clickAt(10, 10);
    fire('pointerdown', { button: 2, clientX: 10, clientY: 10 });
    fire('pointerup', { button: 2, clientX: 10, clientY: 10 });
    expect(await secondary).toEqual({ kind: 'click' });
  });

  it("leaves one pointer's drag to its own release when another pointer comes up or is canceled", async () => {
    for (const end of ['pointerup', 'pointercancel']) {
      const got = captureGesture(window, { kinds: ['drag'] });
      let settled = false;
      void got.then(() => { settled = true; });
      fire('pointerdown', { pointerType: 'touch', clientX: 0, clientY: 0 });
      fire('pointermove', { pointerType: 'touch', clientX: 40, clientY: 0 });
      fire('pointerdown', { pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 0 });
      fire(end, { pointerId: 2, pointerType: 'touch', clientX: 100, clientY: 0 });
      await Promise.resolve();
      expect(settled).toBe(false);
      fire('pointerup', { pointerType: 'touch', clientX: 40, clientY: 0 });
      expect(await got).toEqual({ kind: 'drag' });
    }
  });

  it('captures a right click as a context menu, and keeps the native menu shut', async () => {
    const got = captureGesture(window, { kinds: ['click', 'contextMenu'] });
    fire('pointerdown', { button: 2, clientX: 0, clientY: 0, shiftKey: true });
    const menu = fire('contextmenu', { button: 2, shiftKey: true });
    fire('pointerup', { button: 2, clientX: 0, clientY: 0, shiftKey: true });
    expect(await got).toEqual({ kind: 'contextMenu', mods: { shift: true } });
    expect(menu.defaultPrevented).toBe(true);
  });

  it('captures a secondary drag even when the menu event arrives at the press, as on macOS and Linux', async () => {
    const got = captureGesture(window, { kinds: ['drag', 'contextMenu'] });
    fire('pointerdown', { button: 2, clientX: 0, clientY: 0 });
    const menu = fire('contextmenu', { button: 2, clientX: 0, clientY: 0 });
    fire('pointermove', { button: 2, clientX: DRAG_THRESHOLD_PX + 1, clientY: 0 });
    fire('pointerup', { button: 2, clientX: DRAG_THRESHOLD_PX + 1, clientY: 0 });
    expect(await got).toEqual({ kind: 'drag', button: 'secondary' });
    expect(menu.defaultPrevented).toBe(true);
  });

  it('reads a touch hold by the long-press time it is given, as the dispatcher reads the kit setting', async () => {
    vi.useFakeTimers();
    const touch = { pointerType: 'touch', clientX: 0, clientY: 0 };
    const long = captureGesture(window, { kinds: ['click', 'contextMenu'], longPressMs: 1000 });
    fire('pointerdown', touch);
    vi.advanceTimersByTime(700);
    fire('pointerup', touch);
    expect(await long).toEqual({ kind: 'click' });
    vi.advanceTimersByTime(1000);

    const short = captureGesture(window, { kinds: ['click', 'contextMenu'], longPressMs: 300 });
    fire('pointerdown', { ...touch, pointerId: 2 });
    vi.advanceTimersByTime(400);
    expect(await short).toEqual({ kind: 'contextMenu' });
    fire('pointerup', { ...touch, pointerId: 2 });
  });

  describe("a held primary press's native menu", () => {
    // A browser that sends `contextmenu` as a plain MouseEvent names no pointer; it opens where the press is.
    const unnamed = (init: MouseEventInit = {}): MouseEvent => {
      const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0, ...init });
      window.dispatchEvent(e);
      return e;
    };
    const named = (init: PointerEventInit = {}): MouseEvent => fire('contextmenu', { clientX: 0, clientY: 0, ...init });

    for (const [how, menu] of [['naming its pointer', named], ['naming none', unnamed]] as const) {
      it(`waits for a Ctrl press's travel or release on a Mac, ${how}`, async () => {
        const dragged = captureGesture(window, { apple: true });
        fire('pointerdown', { clientX: 0, clientY: 0, ctrlKey: true });
        expect(menu({ ctrlKey: true }).defaultPrevented).toBe(true);
        expect(await isSettled(dragged)).toBe(false);
        fire('pointermove', { clientX: pastDrag, clientY: 0, ctrlKey: true });
        fire('pointerup', { clientX: pastDrag, clientY: 0, ctrlKey: true });
        expect(await dragged).toEqual({ kind: 'drag', mods: { ctrl: true } });
        await new Promise((r) => setTimeout(r, 5));

        const clicked = captureGesture(window, { apple: true });
        fire('pointerdown', { pointerId: 2, clientX: 0, clientY: 0, ctrlKey: true });
        expect(menu({ pointerId: 2, ctrlKey: true }).defaultPrevented).toBe(true);
        fire('pointerup', { pointerId: 2, clientX: 0, clientY: 0, ctrlKey: true });
        expect(await clicked).toEqual({ kind: 'contextMenu', mods: { ctrl: true } });
      });

      it(`is a touch hold's long press, kept from the page, ${how}`, async () => {
        const touch = { pointerType: 'touch', clientX: 0, clientY: 0 };
        const asked = captureGesture(window, { kinds: ['click', 'contextMenu'] });
        fire('pointerdown', touch);
        expect(menu(touch).defaultPrevented).toBe(true);
        expect(await asked).toEqual({ kind: 'contextMenu' });
        fire('pointerup', touch);
        await new Promise((r) => setTimeout(r, 5));

        const unasked = captureGesture(window, { kinds: ['click', 'drag'] });
        fire('pointerdown', { ...touch, pointerId: 3 });
        expect(menu({ ...touch, pointerId: 3 }).defaultPrevented).toBe(true);
        fire('pointerup', { ...touch, pointerId: 3 });
        expect(await unasked).toEqual({ kind: 'click' });
      });

      it(`is kept from the page after Escape settles mid-press, ${how}`, async () => {
        const got = captureGesture(window, { kinds: ['click', 'drag'] });
        fire('pointerdown', { pointerId: 4, clientX: 0, clientY: 0, ctrlKey: true });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
        expect(await got).toBeNull();
        expect(menu({ pointerId: 4, ctrlKey: true }).defaultPrevented).toBe(true);
        fire('pointerup', { pointerId: 4, clientX: 0, clientY: 0 });
      });
    }
  });

  it('captures a context menu opened from the keyboard, with no press', async () => {
    const got = captureGesture(window, { kinds: ['click', 'contextMenu'] });
    fire('contextmenu', { button: 0, pointerId: -1, pointerType: '' });
    expect(await got).toEqual({ kind: 'contextMenu' });
  });

  it('captures a middle or secondary drag with its button', async () => {
    for (const [code, button] of [[1, 'middle'], [2, 'secondary']] as const) {
      const got = captureGesture(window, { kinds: ['drag'] });
      fire('pointerdown', { button: code, clientX: 0, clientY: 0 });
      fire('pointermove', { button: code, clientX: DRAG_THRESHOLD_PX + 1, clientY: 0 });
      fire('pointerup', { button: code, clientX: DRAG_THRESHOLD_PX + 1, clientY: 0 });
      expect(await got).toEqual({ kind: 'drag', button });
    }
  });

  it("reads a pen's eraser as the primary button, as the dispatcher does", async () => {
    const got = captureGesture(window, { kinds: ['click'] });
    clickAt(0, 0, { pointerType: 'pen', button: 5 });
    expect(await got).toEqual({ kind: 'click' });
  });

  it('takes every event of what it captures from the page', async () => {
    const heard: string[] = [];
    const listen = (e: Event): void => { heard.push(e.type); };
    const types = ['pointerdown', 'pointermove', 'pointerup', 'click'];
    for (const t of types) document.body.addEventListener(t, listen);
    const got = captureGesture(window, { kinds: ['click'] });
    const down = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 1, clientX: 0, clientY: 0 });
    document.body.dispatchEvent(down);
    document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 0, clientY: 0 }));
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(click);
    expect(await got).toEqual({ kind: 'click' });
    for (const t of types) document.body.removeEventListener(t, listen);
    expect(heard).toEqual([]);
    expect(down.defaultPrevented).toBe(true);
    expect(click.defaultPrevented).toBe(true);
  });

  it('takes the release and click of a press still held when Escape settles it', async () => {
    const heard: string[] = [];
    const listen = (e: Event): void => { heard.push(e.type); };
    const types = ['pointerup', 'click', 'auxclick'];
    for (const t of types) document.body.addEventListener(t, listen);
    const got = captureGesture(window, { kinds: ['click', 'contextMenu'] });
    fire('pointerdown', { clientX: 0, clientY: 0 });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(await got).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    const up = new PointerEvent('pointerup', { bubbles: true, cancelable: true, pointerId: 1 });
    document.body.dispatchEvent(up);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(click);
    expect(heard).toEqual([]);
    expect(click.defaultPrevented).toBe(true);

    // A Control-click, its menu fired at the press as macOS does, settled by Escape before its release.
    const menu = captureGesture(window, { kinds: ['contextMenu'] });
    fire('pointerdown', { pointerId: 2, ctrlKey: true });
    expect(fire('contextmenu', { pointerId: 2, ctrlKey: true }).defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(await menu).toBeNull();
    await new Promise((r) => setTimeout(r, 5));
    document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }));
    document.body.dispatchEvent(new MouseEvent('auxclick', { bubbles: true }));
    expect(heard).toEqual([]);

    // Once the release is in, the page hears its pointer again.
    await new Promise((r) => setTimeout(r, 5));
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    for (const t of types) document.body.removeEventListener(t, listen);
    expect(heard).toEqual(['click']);
  });

  it('captures a keystroke beside pointer gestures', async () => {
    const got = captureGesture(window, { kinds: ['key', 'click'], apple: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', metaKey: true, cancelable: true }));
    expect(await got).toEqual(key('Mod+K'));
  });

  it('leaves the pointer alone when it takes keys only', async () => {
    const got = captureGesture(window, { kinds: ['key'] });
    const down = fire('pointerdown', { clientX: 0, clientY: 0 });
    fire('pointerup', { clientX: 0, clientY: 0 });
    expect(down.defaultPrevented).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', cancelable: true }));
    expect(await got).toEqual(key('a'));
  });

  it('resolves null on Escape, even mid-press, and on abort', async () => {
    const esc = captureGesture(window, { kinds: ['click', 'drag'] });
    fire('pointerdown', { clientX: 0, clientY: 0 });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(await esc).toBeNull();
    fire('pointerup', { clientX: 0, clientY: 0 });
    await new Promise((r) => setTimeout(r, 5));

    const ctl = new AbortController();
    const aborted = captureGesture(window, { kinds: ['click'], signal: ctl.signal });
    ctl.abort();
    expect(await aborted).toBeNull();
  });

  it('settles on a click held back for a double click when Escape comes in the window', async () => {
    vi.useFakeTimers();
    const got = captureGesture(window, { kinds: ['click', 'doubleClick'] });
    clickAt(10, 10);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
    expect(await got).toEqual({ kind: 'click' });
  });

  it('waits past the autorepeat of a key held down before it began', async () => {
    const got = captureGesture(window, { kinds: ['key'] });
    const repeat = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true });
    window.dispatchEvent(repeat);
    expect(repeat.defaultPrevented).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', cancelable: true }));
    expect(await got).toEqual(key('b'));
  });

  it('waits past a dead key and a key an IME is composing', async () => {
    const got = captureGesture(window, { kinds: ['key'] });
    const press = (init: KeyboardEventInit): void => { window.dispatchEvent(new KeyboardEvent('keydown', { cancelable: true, ...init })); };
    press({ key: 'Dead', code: 'Backquote' });
    press({ key: 'Process', code: 'KeyA' });
    press({ key: 'Escape', isComposing: true });
    press({ key: 'b', code: 'KeyB' });
    expect(await got).toEqual(key('b'));
  });

  it("waits past an IME's keys that Safari sends with keyCode 229 and isComposing already false", async () => {
    const got = captureGesture(window, { kinds: ['key'], apple: true });
    const press = (init: KeyboardEventInit & { keyCode?: number }): boolean => {
      const e = new KeyboardEvent('keydown', { cancelable: true, ...init });
      if (init.keyCode !== undefined) Object.defineProperty(e, 'keyCode', { value: init.keyCode });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(press({ key: 'Enter', code: 'Enter', keyCode: 229 })).toBe(false);
    expect(press({ key: 'Escape', code: 'Escape', keyCode: 229 })).toBe(false);
    expect(await isSettled(got)).toBe(false);
    // A dead key under Alt may report 229 too, and is still a chord by its letter.
    press({ key: 'Dead', code: 'KeyE', altKey: true, keyCode: 229 });
    expect(await got).toEqual(key('Alt+E'));
  });

  it('captures a chord by the key the dispatcher matches it on', async () => {
    const dead = captureGesture(window, { kinds: ['key'], apple: true });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Dead', code: 'KeyE', altKey: true, cancelable: true }));
    expect(await dead).toEqual(key('Alt+E'));
    const cyrillic = captureGesture(window, { kinds: ['key'], apple: false });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'я', code: 'KeyZ', ctrlKey: true, cancelable: true }));
    expect(await cyrillic).toEqual(key('Mod+Z'));
  });

  it('captures a character AltGr typed without the Ctrl and Alt it reports', async () => {
    const got = captureGesture(window, { kinds: ['key'], apple: false });
    const e = new KeyboardEvent('keydown', { key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, cancelable: true });
    Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
    window.dispatchEvent(e);
    expect(await got).toEqual(key('@'));
  });
});

/** Whether `got` has settled, once pending microtasks have run. */
const isSettled = async (got: Promise<unknown>): Promise<boolean> => {
  let settled = false;
  void got.then(() => { settled = true; });
  await Promise.resolve();
  return settled;
};

/** An element on the page with one beside it, and what the page hears of `types` on either. */
function page(...types: string[]) {
  const target = document.body.appendChild(document.createElement('button'));
  const other = document.body.appendChild(document.createElement('div'));
  const heard: string[] = [];
  for (const el of [target, other]) for (const t of types) el.addEventListener(t, () => { heard.push(t); });
  onTestFinished(() => { target.remove(); other.remove(); });
  const send = (el: Element, type: string, init: PointerEventInit = {}): PointerEvent => {
    const e = new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', ...init });
    el.dispatchEvent(e);
    return e;
  };
  return { target, other, heard, send };
}

const pastDrag = DRAG_THRESHOLD_PX + 1;

describe('the presses captureGesture takes', () => {
  it('lets go of a press released over another element, then leaves the page alone', async () => {
    const { target, other, heard, send } = page('pointerup', 'click', 'contextmenu');
    const got = captureGesture(target, { kinds: ['key', 'click'] });
    send(target, 'pointerdown', { buttons: 1 });
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', code: 'KeyA', bubbles: true, cancelable: true }));
    expect(await got).toEqual(key('a'));
    send(other, 'pointerup');
    expect(heard).toEqual([]);
    target.click();
    send(target, 'contextmenu', { pointerId: -1, pointerType: '' });
    expect(heard).toEqual(['click', 'contextmenu']);
  });

  it('keeps one drag per pointer', async () => {
    const got = captureGesture(window, { kinds: ['drag'] });
    fire('pointerdown', { pointerId: 5, pointerType: 'pen', shiftKey: true });
    fire('pointermove', { pointerId: 5, pointerType: 'pen', clientX: pastDrag });
    fire('pointerdown', { pointerId: 6, pointerType: 'touch' });
    fire('pointermove', { pointerId: 6, pointerType: 'touch', clientX: pastDrag });
    fire('pointerup', { pointerId: 5, pointerType: 'pen', clientX: pastDrag });
    expect(await got).toEqual({ kind: 'drag', mods: { shift: true } });
    fire('pointerup', { pointerId: 6, pointerType: 'touch', clientX: pastDrag });
  });

  it('leaves the back and forward buttons to the browser', async () => {
    const ctl = new AbortController();
    const got = captureGesture(window, { kinds: ['drag'], signal: ctl.signal });
    for (const button of [3, 4]) {
      for (const type of ['pointerdown', 'pointerup', 'auxclick']) {
        expect(fire(type, { button }).defaultPrevented, `${type} ${button}`).toBe(false);
      }
    }
    ctl.abort();
    expect(await got).toBeNull();
  });

  it('drops a drag whose release was lost, at the next press, a move with no button, or a blur', async () => {
    const losses: (() => void)[] = [
      () => {},
      () => { fire('pointermove', { clientX: pastDrag, buttons: 0 }); },
      () => { window.dispatchEvent(new Event('blur')); },
    ];
    for (const lose of losses) {
      const ctl = new AbortController();
      const got = captureGesture(window, { kinds: ['drag'], signal: ctl.signal });
      fire('pointerdown', { buttons: 1 });
      fire('pointermove', { clientX: pastDrag, buttons: 1 });
      lose();
      fire('pointerdown', { buttons: 1 });
      fire('pointerup');
      expect(await isSettled(got)).toBe(false);
      ctl.abort();
    }
  });

  it("captures the pointer on another window's element", async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    onTestFinished(() => { frame.remove(); });
    const doc = frame.contentDocument!;
    const el = doc.body.appendChild(doc.createElement('div'));
    const setPointerCapture = vi.fn();
    Object.defineProperty(el, 'setPointerCapture', { value: setPointerCapture });
    const ctl = new AbortController();
    const got = captureGesture(el, { kinds: ['drag'], signal: ctl.signal });
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'mouse' }));
    expect(setPointerCapture).toHaveBeenCalledWith(3);
    ctl.abort();
    expect(await got).toBeNull();
  });

  it('keeps a touch on the target from panning while it takes drags, until it settles and the press is up', async () => {
    const { target, other, send } = page();
    const touch = (el: Element, type: string): boolean => {
      const e = new Event(type, { bubbles: true, cancelable: true });
      el.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const tapped = captureGesture(target, { kinds: ['click', 'drag'] });
    expect(touch(target, 'touchstart')).toBe(true);
    expect(touch(other, 'touchstart')).toBe(false);
    send(target, 'pointerdown', { pointerType: 'touch', buttons: 1 });
    expect(touch(target, 'touchmove')).toBe(true);
    send(target, 'pointerup', { pointerType: 'touch' });
    expect(await tapped).toEqual({ kind: 'click' });
    expect(touch(target, 'touchstart')).toBe(false);

    const escaped = captureGesture(target, { kinds: ['drag'] });
    send(target, 'pointerdown', { pointerId: 2, pointerType: 'touch', buttons: 1 });
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(await escaped).toBeNull();
    expect(touch(target, 'touchmove')).toBe(true);
    send(target, 'pointerup', { pointerId: 2, pointerType: 'touch' });
    expect(touch(target, 'touchmove')).toBe(false);

    const ctl = new AbortController();
    const clicks = captureGesture(target, { kinds: ['click'], signal: ctl.signal });
    expect(touch(target, 'touchstart')).toBe(false);
    ctl.abort();
    expect(await clicks).toBeNull();
  });

  it('keeps a drag through an element losing focus', async () => {
    const { target, send } = page();
    const got = captureGesture(target, { kinds: ['drag'] });
    send(target, 'pointerdown', { buttons: 1 });
    send(target, 'pointermove', { clientX: pastDrag, buttons: 1 });
    target.dispatchEvent(new FocusEvent('blur'));
    send(target, 'pointerup', { clientX: pastDrag });
    expect(await got).toEqual({ kind: 'drag' });
  });

  it("captures a keyboard's menu after a secondary press lost its release", async () => {
    const got = captureGesture(window, { kinds: ['contextMenu'] });
    fire('pointerdown', { button: 2, buttons: 2 });
    fire('pointerdown', { button: 0, buttons: 1 });
    // A browser that names no pointer on its menus.
    window.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true, clientX: 90 }));
    expect(await got).toEqual({ kind: 'contextMenu' });
    fire('pointerup');
  });

  it('lets a key press the button it is on while only pointer gestures are captured', async () => {
    const { target, heard } = page('click');
    const ctl = new AbortController();
    const got = captureGesture(target, { kinds: ['drag'], signal: ctl.signal });
    target.click();
    expect(heard).toEqual(['click']);
    ctl.abort();
    expect(await got).toBeNull();
  });

  it("takes a touch tap's click that comes in a task after its release", async () => {
    const ctl = new AbortController();
    const got = captureGesture(window, { kinds: ['drag'], signal: ctl.signal });
    fire('pointerdown', { pointerId: 7, pointerType: 'touch' });
    fire('pointerup', { pointerId: 7, pointerType: 'touch' });
    await new Promise((r) => setTimeout(r, 5));
    expect(fire('click', { pointerId: 7, pointerType: 'touch', detail: 1 }).defaultPrevented).toBe(true);
    ctl.abort();
    expect(await got).toBeNull();
  });

  it("takes a tap's click from a browser that names no pointer and rounds the click's position", async () => {
    const ctl = new AbortController();
    const got = captureGesture(window, { kinds: ['drag'], signal: ctl.signal });
    fire('pointerdown', { pointerId: 8, pointerType: 'touch', clientX: 10.4, clientY: 20.6 });
    fire('pointerup', { pointerId: 8, pointerType: 'touch', clientX: 10.4, clientY: 20.6 });
    await new Promise((r) => setTimeout(r, 5));
    const click = (x: number): boolean => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: 21, detail: 1 });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(click(300)).toBe(false);
    expect(click(10)).toBe(true);
    ctl.abort();
    expect(await got).toBeNull();
  });

  it("leaves the page its menu for a right click elsewhere just after one on the target", async () => {
    const { target, other, heard, send } = page('contextmenu');
    const ctl = new AbortController();
    const got = captureGesture(target, { kinds: ['drag'], signal: ctl.signal });
    send(target, 'pointerdown', { button: 2, buttons: 2 });
    expect(send(target, 'contextmenu', { button: 2 }).defaultPrevented).toBe(true);
    send(target, 'pointerup', { button: 2 });
    send(other, 'pointerdown', { button: 2, buttons: 2, clientX: 200 });
    expect(send(other, 'contextmenu', { button: 2, clientX: 200 }).defaultPrevented).toBe(false);
    expect(heard).toEqual(['contextmenu']);
    send(other, 'pointerup', { button: 2, clientX: 200 });
    ctl.abort();
    expect(await got).toBeNull();
  });

  it('waits past a secondary drag whose menu comes after its release, as on Windows', async () => {
    const got = captureGesture(window, { kinds: ['contextMenu'] });
    fire('pointerdown', { button: 2, buttons: 2 });
    fire('pointermove', { clientX: pastDrag, buttons: 2 });
    fire('pointerup', { button: 2, clientX: pastDrag });
    const menu = fire('contextmenu', { button: 2, clientX: pastDrag });
    expect(menu.defaultPrevented).toBe(true);
    expect(await isSettled(got)).toBe(false);
    fire('contextmenu', { button: 0, pointerId: -1, pointerType: '' });
    expect(await got).toEqual({ kind: 'contextMenu' });
  });
});

describe('what captureGesture takes', () => {
  it('reaches no listener added to the target while it waits, whether it settles the capture or follows it', async () => {
    const heard: string[] = [];
    const listener = (e: Event): void => { heard.push(e.type); };
    const listen = (...types: string[]): void => {
      for (const type of types) window.addEventListener(type, listener, true);
      onTestFinished(() => { for (const type of types) window.removeEventListener(type, listener, true); });
    };
    const press = (init: KeyboardEventInit = {}): void => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, cancelable: true, ...init }));
    };

    const chord = captureGesture(window, { kinds: ['key'] });
    listen('keydown');
    press();
    press({ repeat: true });
    await chord;
    const click = captureGesture(window, { kinds: ['click'] });
    listen('pointerdown', 'pointerup', 'click');
    clickAt(10, 10);
    await click;
    expect(heard).toEqual([]);
  });
});

describe('the key captureGesture settles on', () => {
  const send = (type: string, init: KeyboardEventInit): boolean => {
    const e = new KeyboardEvent(type, { cancelable: true, ...init });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  };
  const a = { key: 'a', code: 'KeyA' };

  it('keeps its autorepeat from the page until it comes up', async () => {
    for (const settling of [a, { key: 'Escape', code: 'Escape' }]) {
      const got = captureGesture(window, { kinds: ['key'] });
      send('keydown', settling);
      await got;
      expect(send('keydown', { ...settling, repeat: true })).toBe(true);
      expect(send('keydown', { key: 'b', code: 'KeyB', repeat: true })).toBe(false);
      send('keyup', settling);
      expect(send('keydown', { ...settling, repeat: true })).toBe(false);
    }
  });

  it('keeps its keyup from the page, but not the keyup of a Cmd standing in for one', async () => {
    const early: string[] = [];
    const earlier = (e: Event): void => { early.push((e as KeyboardEvent).key); };
    window.addEventListener('keyup', earlier, true);
    onTestFinished(() => { window.removeEventListener('keyup', earlier, true); });
    const button = document.body.appendChild(document.createElement('button'));
    onTestFinished(() => { button.remove(); });
    const late: string[] = [];
    button.addEventListener('keyup', (e) => { late.push(e.key); });
    const up = (init: KeyboardEventInit): boolean => {
      const e = new KeyboardEvent('keyup', { bubbles: true, cancelable: true, ...init });
      button.dispatchEvent(e);
      return e.defaultPrevented;
    };
    button.focus();
    for (const settling of [{ key: ' ', code: 'Space' }, { key: 'Escape', code: 'Escape' }]) {
      const got = captureGesture(window, { kinds: ['key'] });
      button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...settling }));
      await got;
      expect(up(settling)).toBe(true);
    }
    expect(late).toEqual([]);
    // A listener the window had before the capture still hears it, and releases its key.
    expect(early).toEqual([' ', 'Escape']);

    const cmd = captureGesture(window, { kinds: ['key'] });
    send('keydown', a);
    await cmd;
    send('keydown', { key: 'Meta', code: 'MetaLeft', metaKey: true });
    expect(up({ key: 'Meta', code: 'MetaLeft' })).toBe(false);
    expect(late).toEqual(['Meta']);
  });

  it("keeps the menu a captured menu key raises from the page, at its keydown or just after its keyup", async () => {
    const menu = (): boolean => {
      const e = new PointerEvent('contextmenu', { bubbles: true, cancelable: true, pointerId: -1, pointerType: '' });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    const menuKey = { key: 'ContextMenu', code: 'ContextMenu' };
    const atDown = captureGesture(window, { kinds: ['key'] });
    send('keydown', menuKey);
    expect(await atDown).toEqual(key('ContextMenu'));
    expect(menu()).toBe(true);
    expect(menu()).toBe(false);
    send('keyup', menuKey);

    vi.useFakeTimers();
    const shiftF10 = { key: 'F10', code: 'F10', shiftKey: true };
    const atUp = captureGesture(window, { kinds: ['key'] });
    send('keydown', shiftF10);
    expect(await atUp).toEqual(key('Shift+F10'));
    expect(send('keyup', shiftF10)).toBe(true);
    expect(menu()).toBe(true);

    // Waited for only so long after the keyup, and only until the next key.
    const late = captureGesture(window, { kinds: ['key'] });
    send('keydown', menuKey);
    await late;
    send('keyup', menuKey);
    vi.advanceTimersByTime(MENU_AFTER_RELEASE_MS);
    expect(menu()).toBe(false);
    const next = captureGesture(window, { kinds: ['key'] });
    send('keydown', menuKey);
    await next;
    send('keydown', { key: 'b', code: 'KeyB' });
    expect(menu()).toBe(false);
    send('keyup', menuKey);
  });

  it('is let go when its keyup was missed: at a fresh press, a blur, or the keyup of a Cmd held meanwhile', async () => {
    const losses: (() => void)[] = [
      () => { expect(send('keydown', a)).toBe(false); },
      () => { window.dispatchEvent(new Event('blur')); },
      () => { send('keydown', { key: 'Meta', code: 'MetaLeft', metaKey: true }); send('keyup', { key: 'Meta', code: 'MetaLeft' }); },
    ];
    for (const lose of losses) {
      const got = captureGesture(window, { kinds: ['key'] });
      send('keydown', a);
      await got;
      expect(send('keydown', { ...a, repeat: true })).toBe(true);
      lose();
      expect(send('keydown', { ...a, repeat: true })).toBe(false);
    }
  });
});
