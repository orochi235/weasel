import { describe, expect, it, vi } from 'vitest';
import { offerEscape } from './escapeTakers';

/** An event target that counts the listeners it holds. */
class Counted extends EventTarget {
  count = 0;
  override addEventListener(...args: Parameters<EventTarget['addEventListener']>): void {
    this.count++;
    super.addEventListener(...args);
  }
  override removeEventListener(...args: Parameters<EventTarget['removeEventListener']>): void {
    this.count--;
    super.removeEventListener(...args);
  }
}

const esc = (repeat = false) => new KeyboardEvent('keydown', { key: 'Escape', repeat, cancelable: true });
const up = () => new KeyboardEvent('keyup', { key: 'Escape' });

/** A drag that backs out on Escape and withdraws its offer, as a session does. */
function drag(target: EventTarget, onCancel = vi.fn()) {
  const withdraw = offerEscape(target, () => { withdraw(); onCancel(); return true; });
  return onCancel;
}

describe('offerEscape', () => {
  it("swallows the held press's autorepeat, so a dialog the drag is in does not close on it", () => {
    const onCancel = vi.fn();
    const dialog = vi.fn();
    document.addEventListener('keydown', dialog, true);
    try {
      drag(window, onCancel);
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      for (let i = 0; i < 3; i++) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true }));
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(dialog).not.toHaveBeenCalled();
      window.dispatchEvent(up());
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(dialog).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener('keydown', dialog, true);
    }
  });

  it('backs out of one drag per press with two live, the repeat canceling neither', () => {
    const t = new Counted();
    const first = drag(t);
    const second = drag(t);
    t.dispatchEvent(esc());
    t.dispatchEvent(esc(true));
    t.dispatchEvent(esc(true));
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([0, 1]);
    t.dispatchEvent(up());
    t.dispatchEvent(esc());
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('keeps a drag opened during the hold from the held press, and offers it the next one', () => {
    const t = new Counted();
    drag(t);
    t.dispatchEvent(esc());
    const late = drag(t);
    const repeat = esc(true);
    t.dispatchEvent(repeat);
    expect(late).not.toHaveBeenCalled();
    expect(repeat.defaultPrevented).toBe(true);
    t.dispatchEvent(up());
    t.dispatchEvent(esc());
    expect(late).toHaveBeenCalledTimes(1);
  });

  it('reads a fresh keydown after a missed keyup as a new press, offered to the next drag', () => {
    const t = new Counted();
    const first = drag(t);
    const second = drag(t);
    t.dispatchEvent(esc());
    t.dispatchEvent(esc());
    expect([first.mock.calls.length, second.mock.calls.length]).toEqual([1, 1]);
  });

  it('consumes Escape even when rollback throws as the drag withdraws', () => {
    const rollback = new Error('rollback failed');
    const errors: unknown[] = [];
    const onError = (e: ErrorEvent) => { errors.push(e.error); e.preventDefault(); };
    window.addEventListener('error', onError);
    try {
      const t = new Counted();
      drag(t, vi.fn(() => { throw rollback; }));
      const outer = vi.fn();
      t.addEventListener('keydown', outer);
      const press = esc();
      t.dispatchEvent(press);
      expect(errors).toEqual([rollback]);
      expect(press.defaultPrevented).toBe(true);
      expect(outer).not.toHaveBeenCalled();
      t.dispatchEvent(up());
    } finally {
      window.removeEventListener('error', onError);
    }
  });

  it('swallows held Escape repeats after Meta is pressed and released', () => {
    const t = new Counted();
    drag(t);
    t.dispatchEvent(esc());
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Meta', metaKey: true }));
    t.dispatchEvent(new KeyboardEvent('keyup', { key: 'Meta' }));
    const repeat = esc(true);
    t.dispatchEvent(repeat);
    expect(repeat.defaultPrevented).toBe(true);
    t.dispatchEvent(up());
    expect(t.count).toBe(0);
  });

  it('ends the held press at a blur of the target', () => {
    const t = new Counted();
    drag(t);
    t.dispatchEvent(esc());
    expect(t.count).toBeGreaterThan(0);
    t.dispatchEvent(new Event('blur'));
    expect(t.count).toBe(0);
    const repeat = esc(true);
    t.dispatchEvent(repeat);
    expect(repeat.defaultPrevented).toBe(false);
  });

  it('lets the keyup through, and leaves no listener once the press is over', () => {
    const t = new Counted();
    drag(t);
    t.dispatchEvent(esc());
    expect(t.count).toBeGreaterThan(0);
    const release = up();
    t.dispatchEvent(release);
    expect(release.defaultPrevented).toBe(false);
    expect(t.count).toBe(0);
  });

  it('offers no repeat to a drag when the press was not taken', () => {
    const t = new Counted();
    const declined = vi.fn(() => false);
    const withdraw = offerEscape(t, declined);
    t.dispatchEvent(esc());
    const late = drag(t);
    const repeat = esc(true);
    t.dispatchEvent(repeat);
    expect(late).not.toHaveBeenCalled();
    expect(repeat.defaultPrevented).toBe(false);
    withdraw();
  });

  it('leaves no listener when an offer is withdrawn untaken', () => {
    const t = new Counted();
    const withdraw = offerEscape(t, () => true);
    withdraw();
    expect(t.count).toBe(0);
  });
});
