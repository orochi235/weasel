import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { useDropMotion } from './dropMotion';
import { PATH_ATTR } from '../schemaReads/selection';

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
      // A Proxy reading through to the real style: jsdom's getters (`rotate`, which layoutBoxOf reads) refuse an
      // `Object.create` of it as their receiver.
      const getPropertyValue = (name: string) => (name === '--wzl-motion-fast' ? fast : style.getPropertyValue(name));
      return new Proxy(style, {
        get: (target, key) => (key === 'getPropertyValue' ? getPropertyValue : Reflect.get(target, key)),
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

/** An outer form holding a row `a`, and in its row `b` a form of its own holding a row `x`. */
function Nesting({ on = true, root = 'root' }: { on?: boolean; root?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useDropMotion(ref, on, null, root, 'page');
  return (
    <div ref={ref} data-pref-form="">
      <div {...{ [PATH_ATTR]: 'a' }} data-test-row="" />
      <div {...{ [PATH_ATTR]: 'b' }}><div data-pref-form=""><div {...{ [PATH_ATTR]: 'x' }} data-inner-row="" /></div></div>
    </div>
  );
}

/** Gives `form` a running reflow slide on each of `targets`, each with its `cancel` spied on, and returns them. */
function slidesOn(form: Element, targets: Element[]) {
  const slides = targets.map((target) => ({ id: 'pref-drop-reflow', effect: { target }, cancel: vi.fn() }));
  const getAnimations = vi.fn(() => slides);
  Object.defineProperty(form, 'getAnimations', { configurable: true, value: getAnimations });
  vi.stubGlobal('DOMMatrixReadOnly', class { m41 = 0; m42 = 0; });
  return { slides, getAnimations };
}

it("leaves a nested form's slide running when the outer form is resized, and cancels its own", () => {
  withLayout(() => {
    try {
      const view = render(<Nesting />);
      const form = view.container.firstElementChild!;
      const { slides: [own, inner] } = slidesOn(form, [form.querySelector('[data-test-row]')!, form.querySelector('[data-inner-row]')!]);
      Object.defineProperty(form, 'clientWidth', { configurable: true, value: 300 });
      view.rerender(<Nesting />);
      expect(own!.cancel).toHaveBeenCalled();
      expect(inner!.cancel).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it("stops the form's own slides when motion is turned off, once, and leaves a nested form's", () => {
  withLayout(() => {
    try {
      const view = render(<Nesting />);
      const form = view.container.firstElementChild!;
      const { slides: [own, inner], getAnimations } = slidesOn(form, [form.querySelector('[data-test-row]')!, form.querySelector('[data-inner-row]')!]);
      view.rerender(<Nesting on={false} />);
      expect(own!.cancel).toHaveBeenCalledTimes(1);
      expect(inner!.cancel).not.toHaveBeenCalled();
      const asked = getAnimations.mock.calls.length;
      view.rerender(<Nesting on={false} />);
      expect(getAnimations.mock.calls.length).toBe(asked);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/** Runs `body` with each element drawn at the top its `data-y` names, which `tops` can move, and `animate` given. */
function withTops(body: (tops: Record<string, number>, animate: ReturnType<typeof vi.fn>) => void): void {
  const animate = vi.fn();
  const tops: Record<string, number> = {};
  const original = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
    const name = this.dataset.y;
    return DOMRect.fromRect(name === undefined ? { x: 0, y: 0, width: 400, height: 400 } : { x: 0, y: tops[name] ?? 0, width: 200, height: 20 });
  };
  try {
    Object.defineProperty(HTMLElement.prototype, 'animate', { configurable: true, value: animate });
    body(tops, animate);
  } finally {
    HTMLElement.prototype.getBoundingClientRect = original;
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  }
}

/** A framed group `g` holding its row `x` inside `depth` nested fragments. */
function Framed({ depth }: { depth: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useDropMotion(ref, true, null, 'root', 'page');
  let inner = <div {...{ [PATH_ATTR]: 'g.x' }} data-y="x" />;
  for (let i = depth; i > 0; i--) inner = <div {...{ [PATH_ATTR]: `g.f${i}` }} data-pref-fragment="" style={{ display: 'contents' }}>{inner}</div>;
  return <div ref={ref}><div {...{ [PATH_ATTR]: 'g' }} data-y="g">{inner}</div></div>;
}

it('slides a row inside a fragment only with the group that carries it, a fragment inside a fragment too', () => {
  for (const depth of [1, 2]) {
    withTops((tops, animate) => {
      tops.g = 40;
      tops.x = 60;
      const view = render(<Framed depth={depth} />);
      tops.g = 80;
      tops.x = 100;
      view.rerender(<Framed depth={depth} />);
      const slid = animate.mock.contexts.map((el) => (el as HTMLElement).getAttribute(PATH_ATTR));
      expect(slid).toEqual(['g']);
      expect(animate.mock.calls[0]?.[0]?.[0]).toEqual({ transform: 'translate(0px, -40px)' });
      view.unmount();
    });
  }
});
