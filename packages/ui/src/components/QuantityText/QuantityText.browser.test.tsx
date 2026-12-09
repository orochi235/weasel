import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { fraction, percent, tag, unit } from '@weasel-js/quantity';
import { afterEach, expect, it } from 'vitest';
import { QuantityText } from '@weasel-js/ui/components/QuantityText';

// What a part is drawn in is the cascade's, and whether the spoken copy takes room is layout.

afterEach(cleanup);

const part = (root: Element, type: string) => getComputedStyle(root.querySelector(`[data-part="${type}"]`)!);

it('dims a unit, a percent sign, and a label, and leaves the number in the text color', () => {
  const { container } = render(
    <div>
      <QuantityText vector={[tag(2, unit('ft')), tag(0.5, percent())]} labels={['w', 'h']} />
    </div>,
  );
  const root = container.firstElementChild!;
  const fg = getComputedStyle(root).color;
  const probe = document.createElement('span');
  probe.style.color = 'var(--wzl-fg-muted)';
  root.append(probe);
  const muted = getComputedStyle(probe).color;
  expect(muted).not.toBe(fg);
  expect(part(root, 'number').color).toBe(fg);
  for (const type of ['unit', 'percentSign', 'label']) expect(part(root, type).color).toBe(muted);
  expect(getComputedStyle(root.firstElementChild!).fontVariantNumeric).toBe('tabular-nums');
});

it('keeps the spoken copy of a range out of the line it sits in', () => {
  const alone = render(<QuantityText value={2} />);
  const plain = alone.container.firstElementChild!.getBoundingClientRect();
  const { container } = render(<QuantityText range={[1, 2]} separator="" />);
  const root = container.firstElementChild!;
  const [form, spoken] = root.children;
  expect(spoken!.textContent).toBe('1 to 2');
  expect(root.getBoundingClientRect().width).toBeCloseTo(form!.getBoundingClientRect().width, 1);
  expect(root.getBoundingClientRect().height).toBeCloseTo(plain.height, 1);
  expect(spoken!.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);
});

it('stacks a stacked fraction numerator over denominator, and keeps its text copy out of the line', () => {
  const { container } = render(<QuantityText value={tag(1 / 2, fraction({ form: 'stacked' }))} mute />);
  const root = container.firstElementChild!;
  const [num, den] = [...root.querySelectorAll('mfrac > mn')].map((el) => el.getBoundingClientRect());
  expect(num!.bottom).toBeLessThanOrEqual(den!.top + 1);
  const copy = root.querySelector('data')!.lastElementChild!;
  expect(copy.textContent).toBe('1/2');
  expect(copy.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  expect(root.getBoundingClientRect().width).toBeCloseTo(root.querySelector('math')!.getBoundingClientRect().width, 0);
});

it('draws a stacked fraction in its container\'s face with proportional digits, with room between the bar and each digit', () => {
  const { container } = render(<QuantityText value={tag(1 / 24, fraction({ form: 'stacked' }))} />);
  container.style.fontFamily = 'Cascade Probe, serif';
  const root = container.firstElementChild!;
  const math = root.querySelector('math')!;
  expect(getComputedStyle(math).fontFamily).toBe(getComputedStyle(container).fontFamily);
  expect(getComputedStyle(math).fontVariantNumeric).toBe('proportional-nums');
  const [top, bottom] = Array.from(math.querySelector('mfrac')!.children).map((el) => el.getBoundingClientRect());
  expect(bottom!.top - top!.bottom).toBeGreaterThan(1);
});

it('hangs only the sign that ends a hung vector, leaving each earlier one beside its number', () => {
  const positions = (root: Element, type: string) => [...root.querySelectorAll(`[data-part="${type}"]`)].map((el) => getComputedStyle(el).position);
  const percents = render(<QuantityText vector={[tag(0.25, percent()), tag(0.5, percent())]} hang />).container.firstElementChild!;
  expect(positions(percents, 'percentSign')).toEqual(['static', 'absolute']);
  const mixed = render(<QuantityText vector={[tag(90, unit('deg')), tag(2, unit('ft'))]} hang />).container.firstElementChild!;
  expect(positions(mixed, 'unit')).toEqual(['static', 'static']);
});
