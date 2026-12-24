import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, expect, test, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { bidi } from '@weasel-js/bidi';
import { arcShape, lineShape } from '@weasel-js/geom';
import { registerBidi } from '@weasel-js/text';
import { Along } from './Along';
import { CurvedLabel } from './CurvedLabel';
import s from './CurvedLabel.module.css';

// jsdom lays nothing out: every grapheme is 10 wide.
const realOffset = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
let unregister: () => void;
beforeAll(() => {
  unregister = registerBidi(bidi);
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 10 });
});
afterAll(() => {
  unregister();
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', realOffset);
});
afterEach(cleanup);

const shape = lineShape({ x: 0, y: 0 }, { x: 200, y: 0 });
const spans = () => [...document.querySelectorAll<HTMLElement>('[role="img"] span')];
const x = (el: HTMLElement) => Number.parseFloat(el.style.getPropertyValue('--at-x'));
/** What a reader sees, left to right. */
const shown = () => spans().sort((a, b) => x(a) - x(b)).map((el) => el.textContent).join('');

test('a Hebrew word in a left-to-right label shows in display order', () => {
  render(<Along shape={shape}><CurvedLabel text="ab אבג" /></Along>);
  expect(shown()).toBe('ab גבא');
});

test('a mounted label takes up a bidi engine registered, and loses one removed, at its next render', () => {
  unregister();
  try {
    const { rerender } = render(<Along shape={shape}><CurvedLabel text="ab אבג" /></Along>);
    expect(shown()).toBe('ab אבג');
    const again = registerBidi(bidi);
    rerender(<Along shape={shape}><CurvedLabel text="ab אבג" /></Along>);
    expect(shown()).toBe('ab גבא');
    again();
    rerender(<Along shape={shape}><CurvedLabel text="ab אבג" /></Along>);
    expect(shown()).toBe('ab אבג');
  } finally {
    unregister = registerBidi(bidi);
  }
});

test('right to left, align start puts the text against the right end, still reading forward', () => {
  render(<div dir="rtl"><Along shape={shape} align="start"><CurvedLabel text="abc" /></Along></div>);
  expect(shown()).toBe('abc');
  expect(Math.max(...spans().map(x))).toBeCloseTo(195);
});

test("an ancestor's dir changed with no render here relays the label in the new direction", async () => {
  const { container } = render(<div dir="ltr"><Along shape={shape} align="start"><CurvedLabel text="abc" /></Along></div>);
  expect(Math.min(...spans().map(x))).toBeCloseTo(5);
  await act(async () => {
    (container.firstChild as HTMLElement).setAttribute('dir', 'rtl');
  });
  expect(Math.max(...spans().map(x))).toBeCloseTo(195);
});

test('right to left, a Hebrew label shows reversed and lays its first letter rightmost', () => {
  render(<div dir="rtl"><Along shape={shape} align="start"><CurvedLabel text="אבג (1)" /></Along></div>);
  expect(shown()).toBe('(1) גבא');
  const first = spans().find((el) => el.textContent === 'א')!;
  expect(x(first)).toBeCloseTo(195);
  expect(document.querySelector('[role="img"]')).toHaveAttribute('aria-label', 'אבג (1)');
});

test('right to left, an Arabic word keeps each joined stretch in one span, laid from the right', () => {
  render(<div dir="rtl"><Along shape={shape} align="start"><CurvedLabel text="سلام" /></Along></div>);
  expect(spans().sort((a, b) => x(b) - x(a)).map((el) => el.textContent)).toEqual(['سلا', 'م']);
  expect(document.querySelector('[role="img"]')).toHaveAttribute('aria-label', 'سلام');
});

test('offset lays a label that fits back along the track from where align puts it', () => {
  render(<Along shape={shape}><CurvedLabel text="abc" offset={40} /></Along>);
  spans().map(x).forEach((at, i) => expect(at).toBeCloseTo([50, 60, 70][i]!));
});

test('outside an Along it is its text on one line, still named by it', () => {
  render(<CurvedLabel text="abc" />);
  expect(spans()).toHaveLength(0);
  expect(document.querySelector('[role="img"]')).toHaveTextContent('abc');
  expect(document.querySelector('[role="img"]')).toHaveAttribute('aria-label', 'abc');
});

test('outside an Along the label takes its place in the flow, and along one it spans the run’s box', () => {
  const style = document.createElement('style');
  style.textContent = readFileSync(resolve(__dirname, 'CurvedLabel.module.css'), 'utf8').replaceAll('.label', `.${s.label!.split(' ')[0]}`);
  document.head.append(style);
  try {
    const plain = render(<CurvedLabel text="abc" />);
    expect(getComputedStyle(plain.getByRole('img')).position).not.toBe('absolute');
    plain.unmount();
    const laid = render(<Along shape={shape}><CurvedLabel text="abc" /></Along>);
    expect(getComputedStyle(laid.getByRole('img')).position).toBe('absolute');
  } finally {
    style.remove();
  }
});

test('updates the run when an ancestor class changes label direction', async () => {
  const { container } = render(
    <div>
      <style>{'.reverse-direction [role="img"] { direction: rtl; }'}</style>
      <Along shape={shape} align="start"><CurvedLabel text="abc" /></Along>
    </div>,
  );
  expect(Math.min(...spans().map(x))).toBeCloseTo(5);
  await act(async () => {
    container.firstElementChild!.classList.add('reverse-direction');
  });
  expect(Math.max(...spans().map(x))).toBeCloseTo(195);
});

test('watches each span by the border box its width is measured across', () => {
  const boxes: (string | undefined)[] = [];
  vi.stubGlobal('ResizeObserver', class {
    observe(_el: Element, options?: ResizeObserverOptions) { boxes.push(options?.box); }
    unobserve() {}
    disconnect() {}
  });
  try {
    render(<Along shape={shape}><CurvedLabel text="abc" /></Along>);
    const spanBoxes = boxes.filter((b) => b !== undefined);
    expect(spanBoxes.length).toBeGreaterThan(0);
    expect(new Set(spanBoxes)).toEqual(new Set(['border-box']));
  } finally {
    vi.unstubAllGlobals();
  }
});

const C = { x: 150, y: 150 };
const y = (el: HTMLElement) => Number.parseFloat(el.style.getPropertyValue('--at-y'));
const angle = (el: HTMLElement) => Number.parseFloat(el.style.getPropertyValue('--at-angle'));
const upright = () => spans().every((el) => Math.abs(angle(el)) < 90);
const onCircle = (r: number) => spans().every((el) => Math.abs(Math.hypot(x(el) - C.x, y(el) - C.y) - r) < 1e-6);

for (const dir of ['ltr', 'rtl'] as const) {
  for (const align of ['start', 'end'] as const) {
    test(`${dir}, align ${align} on a 270deg top arc reads upright where the text sits`, () => {
      // 7:30 clockwise over the top to 4:30: either end lies where the arc's outward normal points down.
      const arc = arcShape({ center: C, radius: 100, start: 225, end: 135 });
      render(<div dir={dir}><Along shape={arc} align={align}><CurvedLabel text="abc" /></Along></div>);
      expect(upright()).toBe(true);
      expect(spans().every((el) => y(el) > C.y)).toBe(true);
    });
  }

  for (const direction of ['cw', 'ccw'] as const) {
    for (const offset of [80, -80]) {
      test(`${dir}, a ${direction} full turn keeps text offset ${offset} across the seam on the circle`, () => {
        const circle = arcShape({ center: C, radius: 100, start: 0, end: 0, direction });
        expect(circle.closed).toBe(true);
        render(<div dir={dir}><Along shape={circle} align="start"><CurvedLabel text="abcdef" offset={offset} /></Along></div>);
        expect(onCircle(100)).toBe(true);
        expect(upright()).toBe(true);
      });
    }
  }
}

test('hides a grapheme a whole lap round a closed shape, keeping its span', () => {
  // A circumference of 20π ≈ 62.8 holds six of the ten 10-wide graphemes.
  const circle = arcShape({ center: C, radius: 10, start: 0, end: 0 });
  render(<Along shape={circle}><CurvedLabel text="abcdefghij" /></Along>);
  expect(spans()).toHaveLength(10);
  const hidden = spans().filter((el) => el.style.visibility === 'hidden');
  expect(hidden.map((el) => el.textContent)).toEqual(['g', 'h', 'i', 'j']);
  expect(onCircle(10)).toBe(true);
});
