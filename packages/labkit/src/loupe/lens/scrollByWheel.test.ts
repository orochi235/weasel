import { afterEach, expect, it, vi } from 'vitest';
import { scrollByWheel } from './scrollByWheel';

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
  root.scrollBy = vi.fn();
  return root;
}

afterEach(() => {
  const root = document.documentElement;
  for (const k of ['clientHeight', 'scrollHeight', 'clientWidth', 'scrollWidth', 'scrollBy'])
    delete (root as unknown as Record<string, unknown>)[k];
  delete (document as unknown as Record<string, unknown>).scrollingElement;
  root.style.overflow = '';
  document.body.style.overflow = '';
});

const wheel = () => new WheelEvent('wheel', { deltaY: 40 });

it('scrolls a tall page whose root leaves overflow visible', () => {
  const root = tallRoot();
  expect(scrollByWheel(document.body, wheel())).toBe(true);
  expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40 });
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
  el.scrollBy = vi.fn();
  document.body.append(el);
  return el;
}

it('passes over a body whose overflow went to the viewport, to the page', () => {
  const root = tallRoot();
  const body = document.body;
  body.style.overflow = 'auto';
  for (const [k, v] of Object.entries({ clientHeight: 100, scrollHeight: 400 }))
    Object.defineProperty(body, k, { configurable: true, value: v });
  body.scrollBy = vi.fn();
  try {
    expect(scrollByWheel(body, wheel())).toBe(true);
    expect(body.scrollBy).not.toHaveBeenCalled();
    expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40 });
  } finally {
    for (const k of ['clientHeight', 'scrollHeight', 'scrollBy'])
      delete (body as unknown as Record<string, unknown>)[k];
  }
});

const sideways = (deltaX: number) => new WheelEvent('wheel', { deltaX });

it('scrolls an RTL scroller left from its right end and right from its left, and passes a wheel on at either end', () => {
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 300,
    clientHeight: 100,
    scrollHeight: 100,
    scrollLeft: 0,
  });
  el.style.overflowX = 'auto';
  el.style.direction = 'rtl';
  try {
    expect(scrollByWheel(el, sideways(-40))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: -40, top: 0 });
    vi.mocked(el.scrollBy).mockClear();
    expect(scrollByWheel(el, sideways(40))).toBe(false);
    expect(el.scrollBy).not.toHaveBeenCalled();
    el.scrollLeft = -200;
    expect(scrollByWheel(el, sideways(-40))).toBe(false);
    expect(scrollByWheel(el, sideways(40))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 40, top: 0 });
  } finally {
    el.remove();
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
      expect(el.scrollBy).not.toHaveBeenCalled();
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
    Object.defineProperty(box, k, { configurable: true, value: v });
  box.style.overflowY = 'auto';
  box.scrollBy = vi.fn();
  box.append(document.createElement('slot'));
  shadow.append(box);
  const slotted = document.createElement('span');
  host.append(slotted);
  document.body.append(host);
  try {
    expect(scrollByWheel(slotted, wheel())).toBe(true);
    expect(box.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40 });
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
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 40, top: 0 });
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
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 20, top: 0 });
    expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40 });
  } finally {
    el.remove();
  }
});

it('scrolls a column-reverse scroller up into its negative range, and passes a downward wheel on at zero', () => {
  const root = tallRoot();
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 100,
    clientHeight: 100,
    scrollHeight: 300,
    scrollTop: 0,
  });
  el.style.overflowY = 'auto';
  el.style.display = 'flex';
  el.style.flexDirection = 'column-reverse';
  try {
    expect(scrollByWheel(el, new WheelEvent('wheel', { deltaY: -40 }))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 0, top: -40 });
    vi.mocked(el.scrollBy).mockClear();
    expect(scrollByWheel(el, wheel())).toBe(true);
    expect(el.scrollBy).not.toHaveBeenCalled();
    expect(root.scrollBy).toHaveBeenCalledWith({ left: 0, top: 40 });
  } finally {
    el.remove();
  }
});

it('scrolls a row-reverse scroller left into its negative range from zero', () => {
  const el = scroller({
    clientWidth: 100,
    scrollWidth: 300,
    clientHeight: 100,
    scrollHeight: 100,
    scrollLeft: 0,
  });
  el.style.overflowX = 'auto';
  el.style.display = 'flex';
  el.style.flexDirection = 'row-reverse';
  try {
    expect(scrollByWheel(el, sideways(-40))).toBe(true);
    expect(el.scrollBy).toHaveBeenCalledWith({ left: -40, top: 0 });
    vi.mocked(el.scrollBy).mockClear();
    expect(scrollByWheel(el, sideways(40))).toBe(false);
    expect(el.scrollBy).not.toHaveBeenCalled();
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
    expect(el.scrollBy).toHaveBeenCalledWith({ left: 0, top: 100 });
  } finally {
    el.remove();
  }
});
