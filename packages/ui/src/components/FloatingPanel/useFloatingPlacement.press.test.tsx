import { fireEvent, render } from '@testing-library/react';
import { type ReactNode, useRef } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FloatingPlacement } from 'windease';
import { FloatingPanel } from './FloatingPanel';
import { useFloatingPlacement } from './useFloatingPlacement';

// Every observed element reports one size: a 100x40 panel, a 400x300 host.
const realRO = globalThis.ResizeObserver;

beforeEach(() => {
  globalThis.ResizeObserver = class {
    #cb: ResizeObserverCallback;
    constructor(cb: ResizeObserverCallback) {
      this.#cb = cb;
    }
    observe(target: Element) {
      const [width, height] = target.hasAttribute('data-host') ? [400, 300] : [100, 40];
      this.#cb([{ target, contentRect: { width, height, x: 0, y: 0, top: 0, left: 0 } } as ResizeObserverEntry], this);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  globalThis.ResizeObserver = realRO;
});

const HOME: FloatingPlacement = { x: 0, y: 0, anchor: 'top-left' };

/** A hook host that can drop its panel, or swap it for another, while it stays mounted. */
function Host({ panel, onChange }: { panel: string | null; onChange: (next: FloatingPlacement) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { style, startDrag } = useFloatingPlacement({ panelRef: ref, placement: HOME, onPlacementChange: onChange });
  return panel && <div data-panel={panel} key={panel} onPointerDown={startDrag} ref={ref} style={style} />;
}

function renderHost(panel: string, onChange: (next: FloatingPlacement) => void) {
  const result = render(<div data-host=""><Host onChange={onChange} panel={panel} /></div>);
  const rehost = (next: string | null) => result.rerender(<div data-host=""><Host onChange={onChange} panel={next} /></div>);
  return { ...result, rehost };
}

const pointer = { pointerId: 1, buttons: 1 };

describe('a press whose panel goes before it becomes a drag', () => {
  it('is dropped when the host removes the panel, so a later move and release report nothing', () => {
    const onChange = vi.fn();
    const { container, rehost } = renderHost('a', onChange);
    fireEvent.pointerDown(container.querySelector('[data-panel="a"]') as HTMLElement, { ...pointer, clientX: 100, clientY: 100 });
    rehost(null);
    fireEvent.pointerMove(document, { ...pointer, clientX: 200, clientY: 180 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 200, clientY: 180 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('is dropped when the host replaces the panel, so it never drags the replacement', () => {
    const onChange = vi.fn();
    const { container, rehost } = renderHost('a', onChange);
    fireEvent.pointerDown(container.querySelector('[data-panel="a"]') as HTMLElement, { ...pointer, clientX: 100, clientY: 100 });
    rehost('b');
    fireEvent.pointerMove(document, { ...pointer, clientX: 200, clientY: 180 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 200, clientY: 180 });
    expect(onChange).not.toHaveBeenCalled();
    expect((container.querySelector('[data-panel="b"]') as HTMLElement).style.left).toBe('12px');
  });
});

function WithPortal({ children, onChange }: { children: ReactNode; onChange: (next: FloatingPlacement) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { style, startDrag } = useFloatingPlacement({ panelRef: ref, placement: HOME, onPlacementChange: onChange });
  return <div data-panel="" onPointerDown={startDrag} ref={ref} style={style}>{children}</div>;
}

describe('a press that React bubbles to the panel from outside it', () => {
  it('leaves a press on a control in a portal rendered from inside the panel alone', () => {
    const onChange = vi.fn();
    const onDown = vi.fn();
    const { getByRole } = render(
      <div data-host="" onPointerDown={onDown}>
        <WithPortal onChange={onChange}>{createPortal(<button type="button">pick</button>, document.body)}</WithPortal>
      </div>,
    );
    fireEvent.pointerDown(getByRole('button'), { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 200, clientY: 180 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 200, clientY: 180 });
    expect(onChange).not.toHaveBeenCalled();
    expect(onDown).toHaveBeenCalledTimes(1);
  });
});

describe('a child opting out of dragging inside a web component', () => {
  it('keeps a press on a data-no-drag surface inside an open shadow root from dragging the panel', () => {
    const onChange = vi.fn();
    const { container } = renderHost('a', onChange);
    const panel = container.querySelector('[data-panel="a"]') as HTMLElement;
    const host = panel.appendChild(document.createElement('div'));
    const surface = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
    surface.setAttribute('data-no-drag', '');
    fireEvent.pointerDown(surface, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 200, clientY: 180 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 200, clientY: 180 });
    expect(onChange).not.toHaveBeenCalled();
    expect(panel.style.left).toBe('12px');
  });
});

describe('the release that ends a drag', () => {
  it('drops the panel where the pointer was released, not at the last move reported', () => {
    const onChange = vi.fn();
    const { container } = renderHost('a', onChange);
    fireEvent.pointerDown(container.querySelector('[data-panel="a"]') as HTMLElement, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(document, { ...pointer, clientX: 130, clientY: 100 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 160, clientY: 100 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ x: 72, y: 12 }); // 12 + 60
  });

  it('drops the panel at a release past the threshold that no move came before', () => {
    const onChange = vi.fn();
    const { container } = renderHost('a', onChange);
    fireEvent.pointerDown(container.querySelector('[data-panel="a"]') as HTMLElement, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 130, clientY: 100 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatchObject({ x: 42, y: 12 }); // 12 + 30
  });
});

describe('a drag inside a scaled container', () => {
  it('keeps the panel under the pointer in a container scaled to half size', () => {
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.hasAttribute('data-host') ? new DOMRect(0, 0, 200, 150) : new DOMRect();
    });
    const sized = (node: HTMLDivElement | null) => {
      if (node) {
        Object.defineProperty(node, 'offsetWidth', { value: 400 });
        Object.defineProperty(node, 'offsetHeight', { value: 300 });
      }
    };
    try {
      const { container } = render(
        <div data-host="" ref={sized} style={{ position: 'relative', transform: 'scale(0.5)' }}>
          <Host onChange={() => {}} panel="a" />
        </div>,
      );
      const panel = container.querySelector('[data-panel="a"]') as HTMLElement;
      fireEvent.pointerDown(panel, { ...pointer, clientX: 100, clientY: 100 });
      fireEvent.pointerMove(document, { ...pointer, clientX: 150, clientY: 140 });
      expect(panel.style.left).toBe('112px');
      expect(panel.style.top).toBe('92px');
    } finally {
      rect.mockRestore();
    }
  });
});

it('leaves a press on a no-drag surface in an iframe alone', () => {
  const iframe = document.body.appendChild(document.createElement('iframe'));
  try {
    const onDown = vi.fn();
    const frameBody = iframe.contentDocument!.body;
    const { getByText, unmount } = render(
      <div data-host="" onPointerDown={onDown}>
        <WithPortal onChange={() => {}}><span data-no-drag="">Select text</span></WithPortal>
      </div>,
      { container: frameBody.appendChild(iframe.contentDocument!.createElement('div')) },
    );
    fireEvent.pointerDown(getByText('Select text'), { ...pointer, clientX: 100, clientY: 100 });
    expect(onDown).toHaveBeenCalledTimes(1);
    unmount();
  } finally {
    iframe.remove();
  }
});

it('starts another drag from a drop whose controlled placement is still pending', () => {
  const onChange = vi.fn();
  const { container } = renderHost('a', onChange);
  const panel = container.querySelector('[data-panel="a"]') as HTMLElement;
  fireEvent.pointerDown(panel, { ...pointer, clientX: 100, clientY: 100 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 160, clientY: 100 });
  expect(panel.style.left).toBe('72px');
  fireEvent.pointerDown(panel, { ...pointer, clientX: 160, clientY: 100 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 190, clientY: 100 });
  expect(panel.style.left).toBe('102px');
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ x: 102 }));
});

it('drags an inner panel inside an outer no-drag region', () => {
  const outer = vi.fn();
  const inner = vi.fn();
  const { getByText } = render(<div data-host="">
    <WithPortal onChange={outer}>
      <div data-no-drag=""><WithPortal onChange={inner}><span>Inner header</span></WithPortal></div>
    </WithPortal>
  </div>);
  fireEvent.pointerDown(getByText('Inner header'), { ...pointer, clientX: 100, clientY: 100 });
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 160, clientY: 100 });
  expect(inner).toHaveBeenCalledTimes(1);
  expect(outer).not.toHaveBeenCalled();
});

it('drags a panel from a slotted surface', () => {
  const onChange = vi.fn();
  const host = document.body.appendChild(document.createElement('div'));
  const surface = host.appendChild(document.createElement('span'));
  const shadow = host.attachShadow({ mode: 'open' });
  const root = shadow.appendChild(document.createElement('div'));
  const view = render(<div data-host=""><FloatingPanel onChange={onChange}><slot /></FloatingPanel></div>, { container: root });
  try {
    fireEvent.pointerDown(surface, { ...pointer, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 160, clientY: 100 });
    expect(onChange).toHaveBeenCalledTimes(1);
  } finally {
    view.unmount();
    host.remove();
  }
});

it('claims movement only for the touch that starts a panel press and releases it on cancellation', () => {
  const { getByText } = render(
    <WithPortal onChange={() => {}}>
      <span>Drag surface</span>
      <a href="#guide">Guide</a>
      <p data-no-drag="">Help</p>
      <div style={{ overflowY: 'auto' }}>Scrollable text</div>
    </WithPortal>,
  );
  const scroller = getByText('Scrollable text');
  Object.defineProperties(scroller, { clientHeight: { value: 40 }, scrollHeight: { value: 100 } });

  const press = (target: HTMLElement) => {
    const touch = { identifier: 7, target };
    fireEvent.pointerDown(target, { ...pointer, pointerType: 'touch', clientX: 30, clientY: 30 });
    expect(fireEvent.touchStart(target, { changedTouches: [touch] })).toBe(true);
    return (identifier = touch.identifier) =>
      fireEvent.touchMove(target, { changedTouches: [{ ...touch, identifier }] });
  };

  for (const target of [getByText('Guide'), getByText('Help'), scroller]) expect(press(target)()).toBe(true);
  const surface = getByText('Drag surface');
  const move = press(surface);
  expect(move(8)).toBe(true);
  expect(move()).toBe(false);
  fireEvent.pointerCancel(surface, { pointerId: 1, pointerType: 'touch' });
  expect(move()).toBe(true);
});
