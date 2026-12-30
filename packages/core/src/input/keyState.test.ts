import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createKeyState, type KeyState } from './keyState';

const detachers: Array<() => void> = [];
afterEach(() => {
  while (detachers.length) detachers.pop()!();
  document.body.innerHTML = '';
});

function attached(target: Window | HTMLElement = window, opts?: Parameters<KeyState['attach']>[1]) {
  const keys = createKeyState();
  detachers.push(keys.attach(target, opts));
  return keys;
}

function fire(
  type: 'keydown' | 'keyup',
  code: string,
  init: KeyboardEventInit = {},
  target: EventTarget = window,
): KeyboardEvent {
  const e = new KeyboardEvent(type, { code, key: init.key ?? code, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(e);
  return e;
}

describe('createKeyState', () => {
  it('keeps the first character throughout a code-less key repeat', () => {
    const keys = attached();
    fire('keydown', '', { key: '!', keyCode: 49, shiftKey: true });
    fire('keydown', '', { key: '1', keyCode: 49, repeat: true });
    expect(keys.isKeyDown('!')).toBe(true);
    expect(keys.isKeyDown('1')).toBe(false);
    fire('keyup', '', { key: '1', keyCode: 49 });
    expect(keys.isKeyDown('!')).toBe(false);
  });

  it('takes a press only once across overlapping attachments', () => {
    const target = document.body.appendChild(document.createElement('div'));
    const keys = attached();
    detachers.push(keys.attach(target));
    let taken = 0;
    keys.subscribe(() => { if (keys.take('Space')) taken += 1; });
    fire('keydown', 'Space', { key: ' ' }, target);
    expect(taken).toBe(1);
  });

  it('reconciles a missed release of a code-less modifier', () => {
    const keys = attached();
    fire('keydown', '', { key: 'Shift', shiftKey: true });
    expect(keys.isKeyDown('Shift')).toBe(true);
    fire('keydown', 'KeyA');
    expect(keys.isKeyDown('Shift')).toBe(false);
  });

  it('reports a physical key down between its keydown and keyup', () => {
    const keys = attached();
    expect(keys.isDown('KeyA')).toBe(false);
    fire('keydown', 'KeyA', { key: 'a' });
    expect(keys.isDown('KeyA')).toBe(true);
    expect(keys.isDown(['ArrowLeft', 'KeyA'])).toBe(true);
    expect(keys.codes()).toEqual(new Set(['KeyA']));
    fire('keyup', 'KeyA', { key: 'a' });
    expect(keys.isDown('KeyA')).toBe(false);
  });

  it('releases by code, so a key whose character changed under Shift does not stick', () => {
    const keys = attached();
    fire('keydown', 'KeyA', { key: 'a' });
    fire('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true });
    fire('keyup', 'KeyA', { key: 'A', shiftKey: true });
    expect(keys.isDown('KeyA')).toBe(false);
    expect(keys.isKeyDown('a')).toBe(false);
  });

  it('answers by the key a press produced, single characters case-folded', () => {
    const keys = attached();
    fire('keydown', 'KeyA', { key: 'A', shiftKey: true });
    expect(keys.isKeyDown('a')).toBe(true);
    expect(keys.isKeyDown(['x', 'A'])).toBe(true);
    fire('keydown', 'Space', { key: ' ' });
    expect(keys.isKeyDown(' ')).toBe(true);
  });

  describe('releasing everything when the keyups can no longer arrive', () => {
    it('on window blur', () => {
      const keys = attached();
      fire('keydown', 'KeyA');
      fire('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true });
      window.dispatchEvent(new Event('blur'));
      expect(keys.codes().size).toBe(0);
      expect(keys.modifiers()).toEqual({ shift: false, ctrl: false, alt: false, meta: false });
    });

    it('on window blur after another attachment of the same state detached', () => {
      const keys = createKeyState();
      const a = document.body.appendChild(document.createElement('div'));
      const b = document.body.appendChild(document.createElement('div'));
      const detachA = keys.attach(a);
      detachers.push(keys.attach(b));
      detachA();
      fire('keydown', 'KeyA', {}, b);
      expect(keys.isDown('KeyA')).toBe(true);
      window.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyA')).toBe(false);
    });

    it('when the document is hidden', () => {
      const keys = attached();
      fire('keydown', 'KeyA');
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      hidden.mockRestore();
      expect(keys.isDown('KeyA')).toBe(false);
    });

    it('drops a press nobody took, so it cannot fire after focus returns', () => {
      const keys = attached();
      fire('keydown', 'Space');
      window.dispatchEvent(new Event('blur'));
      expect(keys.take('Space')).toBe(false);
    });

    it('when an element target loses focus to something outside it, and not within it', () => {
      const host = document.createElement('div');
      const inner = document.createElement('button');
      const outside = document.createElement('button');
      host.append(inner);
      document.body.append(host, outside);
      const keys = attached(host);
      fire('keydown', 'KeyA', {}, inner);
      inner.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: host }));
      expect(keys.isDown('KeyA')).toBe(true);
      inner.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
      expect(keys.isDown('KeyA')).toBe(false);
    });

    describe('on an Apple platform', () => {
      beforeEach(() => { vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel'); });
      afterEach(() => { vi.restoreAllMocks(); });

      it('releases the keys a released Meta swallowed the keyups of, and nothing else of Meta', () => {
        const keys = attached();
        fire('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
        fire('keydown', 'ShiftLeft', { key: 'Shift', metaKey: true, shiftKey: true });
        fire('keydown', 'KeyZ', { key: 'z', metaKey: true, shiftKey: true });
        fire('keyup', 'MetaLeft', { key: 'Meta', shiftKey: true });
        expect(keys.isDown('KeyZ')).toBe(false);
        expect(keys.isDown('ShiftLeft')).toBe(true);
      });

      it('keeps held keys while the other Meta key is still down', () => {
        const keys = attached();
        fire('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
        fire('keydown', 'MetaRight', { key: 'Meta', metaKey: true });
        fire('keydown', 'KeyS', { key: 's', metaKey: true });
        fire('keyup', 'MetaLeft', { key: 'Meta', metaKey: true });
        expect(keys.isDown('KeyS')).toBe(true);
        fire('keyup', 'MetaRight', { key: 'Meta' });
        expect(keys.isDown('KeyS')).toBe(false);
      });

      it('releases what Meta swallowed when only the next event’s flags say Meta is up', () => {
        const keys = attached();
        fire('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
        fire('keydown', 'KeyS', { key: 's', metaKey: true });
        fire('keydown', 'KeyA', { key: 'a' });
        expect(keys.isDown('KeyS')).toBe(false);
        expect(keys.isDown('KeyA')).toBe(true);
      });
    });

    it('keeps held keys through a Meta tap off an Apple platform, where their keyups still arrive', () => {
      vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
      try {
        const keys = attached();
        fire('keydown', 'KeyW', { key: 'w' });
        fire('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
        fire('keyup', 'MetaLeft', { key: 'Meta' });
        expect(keys.isDown('KeyW')).toBe(true);
      } finally {
        vi.restoreAllMocks();
      }
    });
  });

  describe("in the target's own window and composed tree", () => {
    function frame(): { win: Window; doc: Document } {
      const iframe = document.body.appendChild(document.createElement('iframe'));
      return { win: iframe.contentWindow!, doc: iframe.contentDocument! };
    }

    it('releases when an element target’s own window blurs or its document hides, not this one’s', () => {
      const { win, doc } = frame();
      const host = doc.body.appendChild(doc.createElement('div'));
      const keys = attached(host);
      fire('keydown', 'KeyW', {}, host);
      window.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyW')).toBe(true);
      win.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyW')).toBe(false);

      fire('keydown', 'KeyW', {}, host);
      const hidden = vi.spyOn(doc, 'hidden', 'get').mockReturnValue(true);
      doc.dispatchEvent(new Event('visibilitychange'));
      hidden.mockRestore();
      expect(keys.isDown('KeyW')).toBe(false);
    });

    it('keeps held keys while focus moves between descendants from another realm', () => {
      const { doc } = frame();
      const host = doc.body.appendChild(doc.createElement('div'));
      const a = host.appendChild(doc.createElement('button'));
      const b = host.appendChild(doc.createElement('button'));
      const keys = attached(host);
      fire('keydown', 'KeyW', {}, a);
      a.dispatchEvent(new FocusEvent('focusout', { relatedTarget: b }));
      expect(keys.isDown('KeyW')).toBe(true);
    });

    it('treats another realm’s window as a window, not an element focus can leave', () => {
      const { win, doc } = frame();
      const keys = attached(win);
      const button = doc.body.appendChild(doc.createElement('button'));
      fire('keydown', 'KeyW', {}, button);
      button.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      expect(keys.isDown('KeyW')).toBe(true);
      win.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyW')).toBe(false);
    });

    it('follows an element target adopted into another document, releasing what it held in the old one', () => {
      const { win, doc } = frame();
      const host = document.body.appendChild(document.createElement('div'));
      const keys = attached(host);
      fire('keydown', 'KeyA', {}, host);
      doc.body.append(host);
      fire('keydown', 'KeyW', {}, host);
      expect(keys.isDown('KeyA')).toBe(false);
      expect(keys.isDown('KeyW')).toBe(true);
      window.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyW')).toBe(true);
      win.dispatchEvent(new Event('blur'));
      expect(keys.isDown('KeyW')).toBe(false);
    });

    it('releases at the first read after an element target is adopted, telling subscribers once the read is over', async () => {
      const reads: Array<(keys: KeyState) => unknown> = [
        (keys) => keys.isDown('KeyW'),
        (keys) => keys.isKeyDown('w'),
        (keys) => keys.take('KeyW'),
        (keys) => keys.codes().size > 0,
        (keys) => keys.modifiers().shift,
      ];
      for (const read of reads) {
        const { win, doc } = frame();
        const host = document.body.appendChild(document.createElement('div'));
        const keys = attached(host);
        fire('keydown', 'KeyW', { key: 'w', shiftKey: true }, host);
        const seen = vi.fn();
        keys.subscribe(seen);
        doc.body.append(host);
        expect(read(keys), String(read)).toBe(false);
        expect(seen).not.toHaveBeenCalled();
        await Promise.resolve();
        expect(seen).toHaveBeenCalledTimes(1);

        fire('keydown', 'KeyW', {}, host);
        win.dispatchEvent(new Event('blur'));
        expect(keys.isDown('KeyW')).toBe(false);
      }
    });

    it.each(['open', 'closed'] as const)('keeps held keys when focus moves to a child slotted into the target in an %s root', (mode) => {
      const outer = document.body.appendChild(document.createElement('div'));
      const root = outer.attachShadow({ mode });
      const wrapper = root.appendChild(document.createElement('div'));
      const own = wrapper.appendChild(document.createElement('button'));
      wrapper.appendChild(document.createElement('slot'));
      const slotted = outer.appendChild(document.createElement('button'));
      const keys = attached(wrapper);
      fire('keydown', 'KeyW', {}, own);
      own.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: slotted }));
      expect(keys.isDown('KeyW')).toBe(true);
      own.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outer }));
      expect(keys.isDown('KeyW')).toBe(false);
    });

    it('hears a keyup whose propagation a handler under the target stops', () => {
      const overlay = document.body.appendChild(document.createElement('div'));
      overlay.addEventListener('keyup', (e) => e.stopPropagation());
      const keys = attached();
      fire('keydown', 'KeyW');
      fire('keyup', 'KeyW', {}, overlay);
      expect(keys.isDown('KeyW')).toBe(false);
    });

    it('prevents an owned keydown only once handlers under the target have seen it', () => {
      const inner = document.body.appendChild(document.createElement('div'));
      let seen: boolean | undefined;
      inner.addEventListener('keydown', (e) => { seen = e.defaultPrevented; });
      attached(window, { preventDefault: ['Space'] });
      expect(fire('keydown', 'Space', {}, inner).defaultPrevented).toBe(true);
      expect(seen).toBe(false);
    });
  });

  it('tells apart keys that report no code by the key each produced', () => {
    const keys = attached();
    fire('keydown', '', { key: 'a' });
    fire('keydown', '', { key: 'b' });
    expect(keys.isKeyDown('a')).toBe(true);
    expect(keys.isKeyDown('b')).toBe(true);
    fire('keyup', '', { key: 'a' });
    expect(keys.isKeyDown('a')).toBe(false);
    expect(keys.isKeyDown('b')).toBe(true);
    expect(keys.codes()).toEqual(new Set());
    expect(keys.take('')).toBe(false);
  });

  describe('a code-less keyup whose key changed since its press', () => {
    it('releases the code-less press, so `!` let go as `1` does not stay down', () => {
      const keys = attached();
      fire('keydown', '', { key: '!' });
      fire('keyup', '', { key: '1' });
      expect(keys.isKeyDown('!')).toBe(false);
    });

    it('releases only the code-less press with the same keyCode when there is one', () => {
      const keys = attached();
      fire('keydown', '', { key: '!', keyCode: 49 });
      fire('keydown', '', { key: 'b', keyCode: 66 });
      fire('keyup', '', { key: '1', keyCode: 49 });
      expect(keys.isKeyDown('!')).toBe(false);
      expect(keys.isKeyDown('b')).toBe(true);
    });

    it('releases every code-less press, and no coded one, when keyCode cannot say', () => {
      const keys = attached();
      fire('keydown', 'KeyW', { key: 'w' });
      fire('keydown', '', { key: '!', keyCode: 229 });
      fire('keydown', '', { key: 'b', keyCode: 229 });
      fire('keyup', '', { key: '1', keyCode: 229 });
      expect(keys.isKeyDown(['!', 'b'])).toBe(false);
      expect(keys.isDown('KeyW')).toBe(true);
    });
  });

  describe('autorepeat', () => {
    it('is not a press', () => {
      const keys = attached();
      fire('keydown', 'Space');
      expect(keys.take('Space')).toBe(true);
      fire('keydown', 'Space', { repeat: true });
      fire('keydown', 'Space', { repeat: true });
      expect(keys.take('Space')).toBe(false);
      expect(keys.isDown('Space')).toBe(true);
    });

    it('re-reports a key held across a focus loss, without inventing a press', () => {
      const keys = attached();
      fire('keydown', 'ArrowRight');
      window.dispatchEvent(new Event('blur'));
      fire('keydown', 'ArrowRight', { repeat: true });
      expect(keys.isDown('ArrowRight')).toBe(true);
      expect(keys.take('ArrowRight')).toBe(false);
    });
  });

  it('take consumes a press once, and any listed code answers', () => {
    const keys = attached();
    fire('keydown', 'KeyW');
    fire('keyup', 'KeyW');
    expect(keys.take(['Space', 'KeyW'])).toBe(true);
    expect(keys.take(['Space', 'KeyW'])).toBe(false);
  });

  it('reconciles modifier keys against the flags every key event carries', () => {
    const keys = attached();
    fire('keydown', 'AltLeft', { key: 'Alt', altKey: true });
    expect(keys.modifiers().alt).toBe(true);
    // The Alt keyup went to another window (alt-tab); the next event says it is up.
    fire('keydown', 'KeyA', { key: 'a' });
    expect(keys.modifiers().alt).toBe(false);
    expect(keys.isDown('AltLeft')).toBe(false);
  });

  it('ignores presses typed into an editable element but still takes their release', () => {
    const input = document.createElement('input');
    document.body.append(input);
    const keys = attached();
    fire('keydown', 'KeyA', {}, input);
    expect(keys.isDown('KeyA')).toBe(false);

    fire('keydown', 'KeyB');
    fire('keyup', 'KeyB', {}, input);
    expect(keys.isDown('KeyB')).toBe(false);
  });

  it('holds no modifier for keys typed into an editable element, and still takes one’s release there', () => {
    const area = document.body.appendChild(document.createElement('textarea'));
    const keys = attached();
    const seen = vi.fn();
    keys.subscribe(seen);
    fire('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true }, area);
    fire('keydown', 'KeyA', { key: 'A', shiftKey: true }, area);
    fire('keyup', 'KeyA', { key: 'A', shiftKey: true }, area);
    expect(keys.modifiers().shift).toBe(false);
    fire('keydown', 'KeyA', { key: 'A', shiftKey: true }, area);
    fire('keyup', 'KeyA', { key: 'A', shiftKey: true });
    expect(keys.modifiers().shift).toBe(false);
    fire('keyup', 'ShiftLeft', { key: 'Shift' }, area);
    expect(seen).not.toHaveBeenCalled();

    fire('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true });
    expect(keys.modifiers().shift).toBe(true);
    fire('keyup', 'ShiftLeft', { key: 'Shift' }, area);
    expect(keys.modifiers().shift).toBe(false);
  });

  it('prevents the default of only the codes it was told to', () => {
    attached(window, { preventDefault: ['Space'] });
    expect(fire('keydown', 'Space').defaultPrevented).toBe(true);
    expect(fire('keydown', 'KeyA').defaultPrevented).toBe(false);
  });

  it('leaves a press made with Ctrl, Alt or Meta held to the browser, keyup included', () => {
    const keys = attached(window, { preventDefault: ['KeyD', 'Space'] });
    for (const mod of ['ctrlKey', 'altKey', 'metaKey'] as const) {
      expect(fire('keydown', 'KeyD', { [mod]: true }).defaultPrevented, mod).toBe(false);
      expect(keys.isDown('KeyD'), mod).toBe(true);
      expect(fire('keyup', 'KeyD').defaultPrevented, mod).toBe(false);
    }
    expect(fire('keydown', 'Space', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(fire('keyup', 'Space', { shiftKey: true }).defaultPrevented).toBe(true);
  });

  it('keeps preventing a key it claimed when a modifier goes down after it', () => {
    attached(window, { preventDefault: ['Space'] });
    fire('keydown', 'Space');
    expect(fire('keydown', 'Space', { ctrlKey: true, repeat: true }).defaultPrevented).toBe(true);
    expect(fire('keyup', 'Space', { ctrlKey: true }).defaultPrevented).toBe(true);
  });

  describe('preventing the keyup of only a press it claimed', () => {
    it('leaves alone an owned key’s release in an editable element whose press it skipped', () => {
      const input = document.body.appendChild(document.createElement('input'));
      const keys = attached(window, { preventDefault: ['Space'] });
      expect(fire('keydown', 'Space', { key: ' ' }, input).defaultPrevented).toBe(false);
      expect(fire('keyup', 'Space', { key: ' ' }, input).defaultPrevented).toBe(false);
      expect(keys.isDown('Space')).toBe(false);
    });

    it('still prevents the release in an editable element of a press it claimed outside one', () => {
      const input = document.body.appendChild(document.createElement('input'));
      attached(window, { preventDefault: ['Space'] });
      expect(fire('keydown', 'Space').defaultPrevented).toBe(true);
      expect(fire('keyup', 'Space', {}, input).defaultPrevented).toBe(true);
    });

    it('drops its claims on release', () => {
      const keys = attached(window, { preventDefault: ['Space'] });
      fire('keydown', 'Space');
      keys.release();
      expect(fire('keyup', 'Space').defaultPrevented).toBe(false);
    });
  });

  describe('a press decided when it went down', () => {
    it('leaves a chord to the browser through its repeats, though its modifier comes up first', () => {
      attached(window, { preventDefault: ['ArrowDown'] });
      expect(fire('keydown', 'ArrowDown', { ctrlKey: true }).defaultPrevented).toBe(false);
      expect(fire('keydown', 'ArrowDown', { repeat: true }).defaultPrevented).toBe(false);
      expect(fire('keyup', 'ArrowDown').defaultPrevented).toBe(false);
    });

    it('keeps a press skipped in an editable element out of the poll once focus moves off it', () => {
      const area = document.body.appendChild(document.createElement('textarea'));
      const keys = attached(window, { preventDefault: ['Space'] });
      fire('keydown', 'Space', { key: ' ', shiftKey: true }, area);
      const repeat = fire('keydown', 'Space', { key: ' ', shiftKey: true, repeat: true });
      expect(repeat.defaultPrevented).toBe(false);
      expect(keys.isDown('Space')).toBe(false);
      expect(keys.isKeyDown(' ')).toBe(false);
      expect(keys.modifiers().shift).toBe(false);
      fire('keyup', 'Space', { key: ' ' });
      fire('keydown', 'Space', { key: ' ' });
      expect(keys.isDown('Space')).toBe(true);
    });

    it('keeps a press it took through repeats that land in an editable element', () => {
      const area = document.body.appendChild(document.createElement('textarea'));
      const keys = attached(window, { preventDefault: ['Space'] });
      fire('keydown', 'Space');
      expect(fire('keydown', 'Space', { repeat: true }, area).defaultPrevented).toBe(true);
      expect(keys.isDown('Space')).toBe(true);
    });

    it('ends with its keyup even where something under the target stops that', () => {
      const child = document.body.appendChild(document.createElement('div'));
      attached(window, { preventDefault: ['Space'] });
      const stop = (e: Event) => { e.stopPropagation(); };
      child.addEventListener('keyup', stop);
      fire('keydown', 'Space', {}, child);
      fire('keyup', 'Space', {}, child);
      child.removeEventListener('keyup', stop);
      child.addEventListener('keydown', stop);
      fire('keydown', 'Space', { ctrlKey: true }, child);
      expect(fire('keyup', 'Space', {}, child).defaultPrevented).toBe(false);
    });

    it('leaves alone the keyup of a press whose keydown never reached it to be prevented', () => {
      const child = document.body.appendChild(document.createElement('div'));
      attached(window, { preventDefault: ['Space'] });
      child.addEventListener('keydown', (e) => { e.stopPropagation(); });
      expect(fire('keydown', 'Space', {}, child).defaultPrevented).toBe(false);
      expect(fire('keyup', 'Space', {}, child).defaultPrevented).toBe(false);
    });
  });

  it('prevents an owned modifier key, whose own press carries its flag', () => {
    attached(window, { preventDefault: ['AltLeft'] });
    expect(fire('keydown', 'AltLeft', { altKey: true }).defaultPrevented).toBe(true);
  });

  it('notifies subscribers on every change, and stops listening on detach', () => {
    const keys = createKeyState();
    const detach = keys.attach(window);
    const seen = vi.fn();
    const unsub = keys.subscribe(seen);
    fire('keydown', 'KeyA');
    fire('keydown', 'KeyA', { repeat: true });
    fire('keyup', 'KeyA');
    expect(seen).toHaveBeenCalledTimes(2);
    unsub();
    detach();
    fire('keydown', 'KeyB');
    expect(keys.isDown('KeyB')).toBe(false);
    expect(seen).toHaveBeenCalledTimes(2);
  });

  it('releases what it holds when detached', () => {
    const keys = createKeyState();
    const detach = keys.attach(window);
    fire('keydown', 'KeyA');
    detach();
    expect(keys.isDown('KeyA')).toBe(false);
  });

  it('leaves what another attachment holds alone when one is detached again', () => {
    const keys = createKeyState();
    const other = document.body.appendChild(document.createElement('div'));
    const detach = keys.attach(document.body.appendChild(document.createElement('div')));
    detachers.push(keys.attach(other));
    detach();
    fire('keydown', 'KeyW', {}, other);
    detach();
    expect(keys.isDown('KeyW')).toBe(true);
  });
});
