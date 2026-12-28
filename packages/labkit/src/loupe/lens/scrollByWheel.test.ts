import { afterEach, expect, it, vi } from 'vitest';
import { scrollByWheel } from './scrollByWheel';

function mockScroll(el: HTMLElement): void {
  el.scrollBy = vi.fn((options?: ScrollToOptions | number) => {
    if (!options || typeof options === 'number') return;
    if (options.left)
      el.scrollLeft = Math.max(
        0,
        Math.min(el.scrollWidth - el.clientWidth, el.scrollLeft + options.left),
      );
    if (options.top)
      el.scrollTop = Math.max(
        0,
        Math.min(el.scrollHeight - el.clientHeight, el.scrollTop + options.top),
      );
  });
}

function tallRoot(): HTMLElement {
  const root = document.documentElement;
  Object.defineProperty(document, 'scrollingElement', { configurable: true, value: root });
  for (const [k, v] of Object.entries({
    clientHeight: 100,
    scrollHeight: 400,
    clientWidth: 100,
    scrollWidth: 100,
  }))
    Object.defineProperty(root, k, { configurable: true, value: v });
  mockScroll(root);
  return root;
}

afterEach(() => {
  const root = document.documentElement;
  for (const k of ['clientHeight', 'scrollHeight', 'clientWidth', 'scrollWidth', 'scrollBy'])
    delete (root as unknown as Record<string, unknown>)[k];
  delete (document as unknown as Record<string, unknown>).scrollingElement;
  root.style.overflow = '';
  root.scrollTop = 0;
  root.scrollLeft = 0;
  document.body.style.overflow = '';
  document.body.style.overscrollBehaviorY = '';
});

const wheel = () => new WheelEvent('wheel', { deltaY: 40 });

it('scrolls a tall page whose root leaves overflow visible', () => {
  const root = tallRoot();
  expect(scrollByWheel(document.body, wheel())).toBe(true);
  expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40, behavior: 'instant' });
});

it.each(['hidden', 'clip'])('leaves a page alone whose root is overflow: %s', (overflow) => {
  const root = tallRoot();
  root.style.overflow = overflow;
  expect(scrollByWheel(document.body, wheel())).toBe(false);
  expect(root.scrollBy).not.toHaveBeenCalled();
});

it('leaves a page alone whose body is overflow: hidden under a visible root', () => {
  const root = tallRoot();
  document.body.style.overflow = 'hidden';
  expect(scrollByWheel(document.body, wheel())).toBe(false);
  expect(root.scrollBy).not.toHaveBeenCalled();
});

function scroller(props: Record<string, number>): HTMLElement {
  const el = document.createElement('div');
  for (const [k, v] of Object.entries(props))
    Object.defineProperty(el, k, { configurable: true, writable: true, value: v });
  mockScroll(el);
  document.body.append(el);
  return el;
}

it('passes over a body whose overflow went to the viewport, to the page', () => {
  const root = tallRoot();
  const body = document.body;
  body.style.overflow = 'auto';
  body.style.overscrollBehaviorY = 'contain';
  for (const [k, v] of Object.entries({ clientHeight: 100, scrollHeight: 400 }))
    Object.defineProperty(body, k, { configurable: true, value: v });
  body.scrollBy = vi.fn();
  try {
    expect(scrollByWheel(body, wheel())).toBe(true);
    expect(body.scrollBy).not.toHaveBeenCalled();
    expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40, behavior: 'instant' });
  } finally {
    for (const k of ['clientHeight', 'scrollHeight', 'scrollBy'])
      delete (body as unknown as Record<string, unknown>)[k];
  }
});

it('scrolls nothing for a Ctrl+wheel, which a browser takes as a pinch zoom', () => {
  const root = tallRoot();
  expect(scrollByWheel(document.body, new WheelEvent('wheel', { deltaY: 40, ctrlKey: true }))).toBe(
    false,
  );
  expect(root.scrollBy).not.toHaveBeenCalled();
});

it.each(['contain', 'none'])(
  'spends the wheel at a scroller at its end whose overscroll-behavior is %s, leaving the page alone',
  (behavior) => {
    const root = tallRoot();
    const el = scroller({
      clientWidth: 100,
      scrollWidth: 100,
      clientHeight: 100,
      scrollHeight: 300,
      scrollTop: 200,
    });
    el.style.overflowY = 'auto';
    el.style.setProperty('overscroll-behavior-y', behavior);
    try {
      expect(scrollByWheel(el, wheel())).toBe(true);
      expect(el.scrollTop).toBe(200);
      expect(root.scrollBy).not.toHaveBeenCalled();
    } finally {
      el.remove();
    }
  },
);

it('scrolls the shadow-tree scroller around the slot a slotted element sits in', () => {
  const host = document.createElement('div');
  const shadow = host.attachShadow({ mode: 'open' });
  const box = document.createElement('div');
  for (const [k, v] of Object.entries({
    clientWidth: 100,
    scrollWidth: 100,
    clientHeight: 100,
    scrollHeight: 300,
    scrollTop: 0,
  }))
    Object.defineProperty(box, k, { configurable: true, writable: true, value: v });
  box.style.overflowY = 'auto';
  mockScroll(box);
  box.append(document.createElement('slot'));
  shadow.append(box);
  const slotted = document.createElement('span');
  host.append(slotted);
  document.body.append(host);
  try {
    expect(scrollByWheel(slotted, wheel())).toBe(true);
    expect(box.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40, behavior: 'instant' });
  } finally {
    host.remove();
  }
});

it('scrolls sideways for a Shift+wheel that has only a vertical delta', () => {
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 300,
    clientHeight: 100,
    scrollHeight: 300,
    scrollLeft: 0,
    scrollTop: 0,
  });
  el.style.overflow = 'auto';
  try {
    expect(scrollByWheel(el, new WheelEvent('wheel', { deltaY: 40, shiftKey: true }))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 40, top: 0, behavior: 'instant' });
  } finally {
    el.remove();
  }
});

it('hands the axis a scroller cannot take to the page, and scrolls the scroller on the other', () => {
  const root = tallRoot();
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 300,
    clientHeight: 100,
    scrollHeight: 100,
    scrollLeft: 0,
  });
  el.style.overflowX = 'auto';
  try {
    expect(scrollByWheel(el, new WheelEvent('wheel', { deltaX: 20, deltaY: 40 }))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 20, top: 0, behavior: 'instant' });
    expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40, behavior: 'instant' });
  } finally {
    el.remove();
  }
});

it('spends the wheel at a contained scroller whose content fits, leaving the page alone', () => {
  const root = tallRoot();
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 100,
    clientHeight: 100,
    scrollHeight: 100,
    scrollTop: 0,
  });
  el.style.overflowY = 'auto';
  el.style.setProperty('overscroll-behavior-y', 'contain');
  try {
    expect(scrollByWheel(el, wheel())).toBe(true);
    expect(el.scrollBy).not.toHaveBeenCalled();
    expect(root.scrollBy).not.toHaveBeenCalled();
  } finally {
    el.remove();
  }
});

it('scrolls the scroller around an inline span by its own page for a page-mode wheel', () => {
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 100,
    clientHeight: 100,
    scrollHeight: 300,
    scrollTop: 0,
  });
  el.style.overflowY = 'auto';
  const span = document.createElement('span');
  el.append(span);
  try {
    expect(scrollByWheel(span, new WheelEvent('wheel', { deltaY: 1, deltaMode: 2 }))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 0, top: 100, behavior: 'instant' });
  } finally {
    el.remove();
  }
});

it.each(['hidden', 'clip'])(
  'honors containment only for scroll containers with overflow: %s',
  (overflow) => {
    const root = tallRoot();
    const el = scroller({ clientHeight: 100, scrollHeight: 300 });
    el.style.overflowY = overflow;
    el.style.overscrollBehaviorY = 'contain';
    try {
      expect(scrollByWheel(el, wheel())).toBe(true);
      expect(el.scrollBy).not.toHaveBeenCalled();
      expect(vi.mocked(root.scrollBy).mock.calls).toHaveLength(overflow === 'clip' ? 1 : 0);
    } finally {
      el.remove();
    }
  },
);
