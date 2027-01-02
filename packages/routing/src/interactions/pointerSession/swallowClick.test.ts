import { afterEach, describe, expect, it, vi } from 'vitest';
import { swallowClick, swallowNextClick, swallowRelease } from './swallowClick';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

function mount() {
  const box = document.body.appendChild(document.createElement('div'));
  const row = box.appendChild(document.createElement('button'));
  const heard = vi.fn();
  row.addEventListener('click', heard);
  const click = () => row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  return { box, heard, click };
}

describe('swallowClick', () => {
  it('stops and cancels the next click inside the target, and only that one', () => {
    const { box, heard, click } = mount();
    swallowClick(box);
    expect(click()).toBe(false);
    expect(heard).not.toHaveBeenCalled();
    expect(click()).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('stops the click reaching a capture listener added on the target after it', () => {
    const { box, heard, click } = mount();
    swallowClick(box);
    const later = vi.fn();
    box.addEventListener('click', later, { capture: true });
    click();
    expect(later).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
  });

  it("swallows only the named pointer's click, and stays armed past another pointer's", () => {
    const { box, heard } = mount();
    const tap = (pointerId?: number) => box.firstChild!.dispatchEvent(
      pointerId === undefined
        ? new MouseEvent('click', { bubbles: true, cancelable: true })
        : new PointerEvent('click', { bubbles: true, cancelable: true, pointerId }),
    );
    swallowClick(box, { pointerId: 2 });
    expect(tap(1)).toBe(true);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(tap(2)).toBe(false);
    expect(heard).toHaveBeenCalledTimes(1);
    expect(tap(2)).toBe(true);
    // A click naming no pointer is still the one swallowed.
    swallowClick(box, { pointerId: 2 });
    expect(tap()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('keeps the default with keepDefault, and lets go when disarmed', () => {
    const { box, heard, click } = mount();
    swallowClick(box, { keepDefault: true });
    expect(click()).toBe(true);
    expect(heard).not.toHaveBeenCalled();
    swallowClick(box)();
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});

describe('swallowNextClick', () => {
  it('swallows a click in this task, and none after it', () => {
    vi.useFakeTimers();
    const { box, heard, click } = mount();
    swallowNextClick(box);
    vi.runAllTimers();
    click();
    expect(heard).toHaveBeenCalledTimes(1);
    swallowNextClick(box);
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('swallows a touch tap\'s click, which comes in a later task, until the next press or key', () => {
    vi.useFakeTimers();
    const { box, heard, click } = mount();
    swallowNextClick(box);
    vi.advanceTimersByTime(50);
    click();
    expect(heard).not.toHaveBeenCalled();
    swallowNextClick(box);
    box.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    click();
    expect(heard).toHaveBeenCalledTimes(1);
    swallowNextClick(box);
    box.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    click();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('clears its timeout as soon as the matching click is swallowed', () => {
    vi.useFakeTimers();
    const { box, click } = mount();
    const before = vi.getTimerCount();
    swallowNextClick(box);
    expect(vi.getTimerCount()).toBe(before + 1);
    click();
    expect(vi.getTimerCount()).toBe(before);
  });

  it('lets a click through after the same pointer releases from a hidden press', () => {
    const { box, heard } = mount();
    const intercept = (e: Event) => e.stopImmediatePropagation();
    window.addEventListener('pointerdown', intercept, true);
    try {
      swallowNextClick(box, { pointerId: 2 });
      box.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 2 }));
      box.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 2 }));
      box.firstElementChild!.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerId: 2 }));
      expect(heard).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('pointerdown', intercept, true);
    }
  });

  it("swallows only its own pointer's click, and still swallows a click that names no pointer", () => {
    vi.useFakeTimers();
    const { box, heard } = mount();
    const tap = (pointerId?: number) => box.firstElementChild!.dispatchEvent(pointerId === undefined
      ? new MouseEvent('click', { bubbles: true, cancelable: true })
      : new PointerEvent('click', { bubbles: true, cancelable: true, pointerId }));
    swallowNextClick(box, { pointerId: 2 });
    tap(3);
    expect(heard).toHaveBeenCalledTimes(1);
    tap(2);
    expect(heard).toHaveBeenCalledTimes(1);
    tap(2);
    expect(heard).toHaveBeenCalledTimes(2);
    swallowNextClick(box, { pointerId: 2 });
    tap(-1);
    expect(heard).toHaveBeenCalledTimes(2);
    swallowNextClick(box, { pointerId: 2 });
    tap();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe('swallowRelease', () => {
  const press = () => new PointerEvent('pointerdown', { bubbles: true, pointerId: 4, buttons: 1 });
  const up = () => document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 4 }));

  it("waits out Escape and a blur, then swallows its release's click and reports done", () => {
    vi.useFakeTimers();
    const { box, heard, click } = mount();
    const onDone = vi.fn();
    swallowRelease(box, press(), { onDone });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    window.dispatchEvent(new Event('blur'));
    expect(onDone).not.toHaveBeenCalled();
    up();
    expect(onDone).toHaveBeenCalledOnce();
    click();
    expect(heard).not.toHaveBeenCalled();
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('ends at a new primary press of its pointer type, and not at a second finger', () => {
    const { box, heard, click } = mount();
    const onDone = vi.fn();
    const touch = (pointerId: number, isPrimary: boolean) =>
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', pointerId, isPrimary, buttons: 1 });
    swallowRelease(box, touch(4, true), { onDone });
    document.dispatchEvent(touch(5, false));
    expect(onDone).not.toHaveBeenCalled();
    document.dispatchEvent(touch(6, true));
    expect(onDone).toHaveBeenCalledOnce();
    up();
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('swallows nothing once canceled, and reports done', () => {
    const { box, heard, click } = mount();
    const onDone = vi.fn();
    const cancel = swallowRelease(box, press(), { onDone });
    cancel();
    expect(onDone).toHaveBeenCalledOnce();
    up();
    click();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
