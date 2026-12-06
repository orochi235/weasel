import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDropMotion } from './dropMotion';
import { PATH_ATTR } from './selection';

afterEach(() => { cleanup(); });

function Form({ on = true, fast }: { on?: boolean; fast?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useDropMotion(ref, on, null, 'root', 'page');
  return <div ref={ref} data-fast={fast}><div {...{ [PATH_ATTR]: 'a' }} data-test-row="" /></div>;
}

it('slides a row by how far it moved in the form\'s own px when an ancestor draws the form at twice its size', () => {
  const animate = vi.fn();
  const original = HTMLElement.prototype.getBoundingClientRect;
  let rowTop = 40;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.dataset.testRow !== undefined) return DOMRect.fromRect({ x: 0, y: rowTop, width: 200, height: 20 });
    return DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 400 });
  };
  try {
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    const view = render(<Form />);
    const form = view.container.firstElementChild as HTMLElement;
    Object.defineProperty(form, 'offsetWidth', { value: 200 });
    Object.defineProperty(form, 'offsetHeight', { value: 200 });
    view.rerender(<Form />);
    animate.mockClear();
    rowTop = 80;
    view.rerender(<Form />);
    expect(animate.mock.calls[0]?.[0]?.[0]).toEqual({ transform: 'translate(0px, -20px)' });
  } finally {
    HTMLElement.prototype.getBoundingClientRect = original;
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  }
});

/** Runs `body` with the test row drawn at `rowTop.y` and every element given `animate`, which it is handed. */
function withLayout(body: (rowTop: { y: number }, animate: ReturnType<typeof vi.fn>) => void): void {
  const animate = vi.fn();
  const rowTop = { y: 40 };
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    if (this.dataset.testRow !== undefined) return DOMRect.fromRect({ x: 0, y: rowTop.y, width: 200, height: 20 });
    return DOMRect.fromRect({ x: 0, y: 0, width: 400, height: 400 });
  };
  try {
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    body(rowTop, animate);
  } finally {
    HTMLElement.prototype.getBoundingClientRect = original;
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  }
}

it('slides nothing on the first render after motion is turned back on, whatever moved while it was off', () => {
  withLayout((rowTop, animate) => {
    const view = render(<Form />);
    view.rerender(<Form on={false} />);
    rowTop.y = 80;
    view.rerender(<Form on={false} />);
    view.rerender(<Form />);
    expect(animate).not.toHaveBeenCalled();
  });
});

it('slides nothing where the theme sets --wzl-motion-fast to zero, and for 120 ms where it sets nothing', () => {
  withLayout((rowTop, animate) => {
    const computed = window.getComputedStyle;
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = computed(el, pseudo);
      const fast = el.getAttribute('data-fast');
      if (fast === null) return style;
      return Object.assign(Object.create(style) as CSSStyleDeclaration, {
        getPropertyValue: (name: string) => (name === '--wzl-motion-fast' ? fast : style.getPropertyValue(name)),
      });
    });
    try {
      const view = render(<Form fast="0ms" />);
      rowTop.y = 80;
      view.rerender(<Form fast="0ms" />);
      expect(animate).not.toHaveBeenCalled();
      rowTop.y = 40;
      view.rerender(<Form fast="" />);
      expect(animate.mock.calls[0]?.[1]).toMatchObject({ duration: 120 });
    } finally {
      vi.restoreAllMocks();
    }
  });
});
