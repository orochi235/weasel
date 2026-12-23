import { act, cleanup, render } from '@testing-library/react';
import { bytes, duration, relative } from '@weasel-js/quantity';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LiveQuantity } from './LiveQuantity';
import meta, { Ago, Countdown } from './LiveQuantity.stories';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'requestAnimationFrame', 'cancelAnimationFrame'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const seconds = 1 / 1000;
/** The drawn figures, without the copy a screen reader gets. */
const text = (c: HTMLElement) => c.querySelector('data')?.textContent;
/** Moves time on in steps, each committed, as frames would: one long jump would fire only the first wake. */
const advance = (ms: number) => {
  for (let left = ms; left > 0; left -= 100) act(() => { vi.advanceTimersByTime(Math.min(100, left)); });
};

it('counts on between readings, redrawing only when its text changes', () => {
  const at = performance.now();
  const { container } = render(<LiveQuantity reading={{ value: 12.2, at, rate: seconds }} display={duration()} locale="en-US" />);
  expect(text(container)).toBe('0:12');
  // One timer waits for the change at 12.5 s: nothing runs per frame.
  expect(vi.getTimerCount()).toBe(1);
  advance(290);
  expect(text(container)).toBe('0:12');
  advance(30);
  expect(text(container)).toBe('0:13');
  advance(1000);
  expect(text(container)).toBe('0:14');
});

it('sleeps for good when paused', () => {
  const { container } = render(<LiveQuantity reading={{ value: 75, at: performance.now(), rate: 0 }} display={duration()} locale="en-US" />);
  expect(text(container)).toBe('1:15');
  expect(vi.getTimerCount()).toBe(0);
});

it('counts down, and counts bytes', () => {
  const at = performance.now();
  const { container, rerender } = render(<LiveQuantity reading={{ value: 10, at, rate: -seconds }} display={duration()} locale="en-US" />);
  advance(600);
  expect(text(container)).toBe('0:09');
  // 100 bytes a millisecond: 1.2 MB turns 1.3 MB at 1.25 MB, half a second on.
  rerender(<LiveQuantity reading={{ value: 1_200_000, at: performance.now(), rate: 100 }} display={bytes()} locale="en-US" />);
  expect(text(container)).toBe('1.2 MB');
  advance(450);
  expect(text(container)).toBe('1.2 MB');
  advance(100);
  expect(text(container)).toBe('1.3 MB');
});

it('holds rather than counting back when a reading lands behind', () => {
  const t0 = performance.now();
  const { container, rerender } = render(<LiveQuantity reading={{ value: 10, at: t0, rate: seconds }} display={duration()} locale="en-US" />);
  advance(20_000);
  expect(text(container)).toBe('0:30');
  // The server says 29.4 s: the readout stays on 0:30 until 29.4 runs on to 30.5.
  rerender(<LiveQuantity reading={{ value: 29.4, at: performance.now(), rate: seconds }} display={duration()} locale="en-US" />);
  expect(text(container)).toBe('0:30');
  advance(1050);
  expect(text(container)).toBe('0:30');
  advance(100);
  expect(text(container)).toBe('0:31');
});

it('reads how long ago, moving a minute at a time', () => {
  // Something that happened 200 s ago: its offset from now falls a second a second.
  const { container } = render(<LiveQuantity reading={{ value: -200, at: performance.now(), rate: -seconds }} display={relative()} locale="en-US" />);
  expect(text(container)).toBe('3 min. ago');
  expect(vi.getTimerCount()).toBe(1);
  advance(39_000);
  expect(text(container)).toBe('3 min. ago');
  advance(2_000);
  expect(text(container)).toBe('4 min. ago');
});

it('draws nothing new while the page is hidden, and catches up when it shows', () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const { container } = render(<LiveQuantity reading={{ value: 0, at: performance.now(), rate: seconds }} display={duration()} locale="en-US" />);
  advance(5_000);
  expect(text(container)).toBe('0:00');
  hidden.mockReturnValue(false);
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  advance(20);
  expect(text(container)).toBe('0:05');
});

it('starts a timed story where its description says, however long after loading it opens', () => {
  advance(60_000);
  const open = (story: typeof Countdown) => {
    const args = { ...meta.args, ...story.args, locale: 'en-US' } as Parameters<typeof LiveQuantity>[0];
    const context = { id: story.name ?? 'story' } as Parameters<NonNullable<typeof meta.render>>[1];
    return render(<>{meta.render ? meta.render(args, context) : <LiveQuantity {...args} />}</>).container;
  };
  expect(text(open(Countdown))).toBe('1:00');
  cleanup();
  expect(text(open(Ago))).toBe('58 sec. ago');
});

it('draws a reading measured a while ago as of now from its first render', () => {
  const at = performance.now();
  advance(400);
  // Measured 400 ms ago at 0.2 s: it reads 0.6 s now, which rounds to 0:01.
  const { container } = render(<LiveQuantity reading={{ value: 0.2, at, rate: seconds }} display={duration()} locale="en-US" />);
  expect(text(container)).toBe('0:01');
});

it('holds against what shows now when a reading arrives late', () => {
  const t0 = performance.now();
  const props = { display: duration(), locale: 'en-US', maxHold: 4000 };
  const { container, rerender } = render(<LiveQuantity reading={{ value: 0, at: t0, rate: seconds }} {...props} />);
  advance(2000);
  expect(text(container)).toBe('0:02');
  // Measured at 1 s and slower: when 0:02 was drawn, at 1.5 s, its line read 1.125 s, 1.5 s of host time behind.
  rerender(<LiveQuantity reading={{ value: 1, at: t0 + 1000, rate: seconds / 4 }} {...props} />);
  expect(text(container)).toBe('0:02');
});

it('keeps its width in layout terms under a scaled ancestor', () => {
  // Under scale(2) the box measures twice its layout width on screen.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, top: 0, left: 0, right: 80, bottom: 20, width: 80, height: 20, toJSON: () => ({}) });
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
    const style = real(el, pseudo);
    return new Proxy(style, { get: (t, k) => (k === 'width' ? '40px' : typeof t[k as keyof CSSStyleDeclaration] === 'function' ? (t[k as keyof CSSStyleDeclaration] as () => unknown).bind(t) : t[k as keyof CSSStyleDeclaration]) });
  });
  const { container } = render(<LiveQuantity reading={{ value: 0, at: performance.now(), rate: seconds }} display={duration()} locale="en-US" />);
  advance(3000);
  const box = container.firstElementChild as HTMLElement;
  expect(box.style.getPropertyValue('--live-quantity-widest')).toBe('40px');
});

it('mounts on a hold its first reading carries, and runs on once the line catches up', () => {
  const at = performance.now();
  const { container } = render(<LiveQuantity reading={{ value: 9, at, rate: seconds, hold: 10 }} display={duration()} locale="en-US" />);
  expect(text(container)).toBe('0:10');
  advance(1450);
  expect(text(container)).toBe('0:10');
  advance(100);
  expect(text(container)).toBe('0:11');
});

it('draws a replacement measured a while ago as of now, with no frame run', () => {
  const props = { display: duration(), locale: 'en-US' };
  const { container, rerender } = render(<LiveQuantity reading={{ value: 0, at: performance.now(), rate: 0 }} {...props} />);
  advance(10_000);
  rerender(<LiveQuantity reading={{ value: 20, at: performance.now() - 2000, rate: seconds }} {...props} />);
  expect(text(container)).toBe('0:22');
});
