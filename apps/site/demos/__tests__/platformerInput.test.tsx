import { describe, it, expect } from 'vitest';
import { useRef } from 'react';
import { act, render } from '@testing-library/react';
import { usePlatformerInput } from '../platformer/useInput';
import type { Input } from '../platformer/physics';

let stage: HTMLElement | null = null;

function mount() {
  let read!: () => Input;
  function Harness() {
    const ref = useRef<HTMLDivElement>(null);
    read = usePlatformerInput(ref);
    return <div ref={ref} tabIndex={0} />;
  }
  const { container } = render(<Harness />);
  stage = container.firstElementChild as HTMLElement;
  return () => read();
}

const key = (type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}, at: EventTarget | null = stage) => {
  let e!: KeyboardEvent;
  act(() => {
    e = new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true, ...init });
    at!.dispatchEvent(e);
  });
  return e;
};

const NONE: Input = { left: false, right: false, jumpHeld: false, jumpPressed: false };

describe('usePlatformerInput', () => {
  it('starts with nothing held', () => {
    expect(mount()()).toEqual(NONE);
  });

  it('tracks a held direction from keydown to keyup', () => {
    const step = mount();
    key('keydown', 'ArrowRight');
    expect(step().right).toBe(true);
    key('keyup', 'ArrowRight');
    expect(step().right).toBe(false);
  });

  it('accepts the WASD positions', () => {
    const step = mount();
    key('keydown', 'KeyA');
    expect(step().left).toBe(true);
    key('keyup', 'KeyA');
    key('keydown', 'KeyD');
    expect(step().right).toBe(true);
  });

  it('reports a jump press to exactly one step, and the hold for as long as it lasts', () => {
    const step = mount();
    key('keydown', 'Space');
    expect(step()).toMatchObject({ jumpHeld: true, jumpPressed: true });
    key('keydown', 'Space', { repeat: true });
    expect(step()).toMatchObject({ jumpHeld: true, jumpPressed: false });
    key('keyup', 'Space');
    expect(step().jumpHeld).toBe(false);
  });

  it('keeps the keys it owns from scrolling the page', () => {
    mount();
    expect(key('keydown', 'Space').defaultPrevented).toBe(true);
    expect(key('keydown', 'ArrowUp').defaultPrevented).toBe(true);
  });

  it('leaves browser shortcuts to the browser, and moves on none of them', () => {
    const step = mount();
    for (const mod of ['ctrlKey', 'metaKey'] as const) {
      expect(key('keydown', 'KeyD', { [mod]: true }).defaultPrevented).toBe(false);
      expect(step()).toEqual(NONE);
      key('keyup', 'KeyD', { [mod]: true });
    }
    key('keydown', 'KeyW', { ctrlKey: true });
    expect(step()).toEqual(NONE);
    key('keyup', 'ControlLeft');
    expect(step().jumpPressed).toBe(false);
  });

  it('still moves on a key pressed with Shift held', () => {
    const step = mount();
    expect(key('keydown', 'KeyD', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(step().right).toBe(true);
  });

  it('leaves keys typed outside the stage to the page', () => {
    const step = mount();
    expect(key('keydown', 'Space', {}, document.body).defaultPrevented).toBe(false);
    expect(step().jumpPressed).toBe(false);
  });

  it('clears everything on window blur so a held key cannot stick', () => {
    const step = mount();
    key('keydown', 'ArrowLeft');
    key('keydown', 'Space');
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(step()).toEqual(NONE);
  });
});
