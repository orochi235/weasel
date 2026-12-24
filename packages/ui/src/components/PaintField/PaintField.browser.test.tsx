import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { PaintField } from '@weasel-js/ui/components/PaintField';
import { PaintInput } from '@weasel-js/ui/components/PaintInput';
import { FillStrokeSwatch } from '@weasel-js/ui/components/FillStrokeSwatch';

import type { GradientPaint } from '@weasel-js/paint';
import { renderWithIcons } from '../../testing/withIcons';

afterEach(cleanup);

const swatchOf = (container: HTMLElement): HTMLElement => container.querySelector<HTMLElement>('button [aria-hidden="true"]')!;

test('a translucent paint shows the checker through it', () => {
  const { container } = render(<PaintField value={{ color: '#ff0000', opacity: 0.5 }} onChange={() => {}} aria-label="Fill" />);
  const layers = getComputedStyle(swatchOf(container)).backgroundImage;
  expect(layers).toMatch(/^linear-gradient\(.*\), repeating-conic-gradient\(/);
});

test("an inheriting paint input shows the checker through the container's translucent paint", () => {
  const { getByRole } = render(
    <PaintInput value="inherit" inherit={{ paint: { color: '#ff0000', opacity: 0.5 }, onInherit: () => {} }} onChange={() => {}} />,
  );
  const layers = getComputedStyle(getByRole('img', { name: /Inherits/ })).backgroundImage;
  expect(layers).toMatch(/^linear-gradient\(.*\), repeating-conic-gradient\(/);
});

test('a built-in tile previews as its tile, closed and inherited', () => {
  const hatch = { kind: 'hatch', color: '#0000ff' } as const;
  const { container, getByRole } = render(
    <>
      <PaintField value={hatch} onChange={() => {}} aria-label="Fill" />
      <PaintInput value="inherit" inherit={{ paint: hatch, onInherit: () => {} }} onChange={() => {}} />
    </>,
  );
  expect(getComputedStyle(swatchOf(container)).backgroundImage).toMatch(/^url\("data:image\/svg\+xml.*repeating-conic-gradient\(/);
  expect(getComputedStyle(getByRole('img', { name: /Inherits/ })).backgroundImage).toMatch(/^url\("data:image\/svg\+xml/);
});

test('an open paint field seeds a fresh gradient for a new subject', () => {
  const oldPaint: GradientPaint = {
    kind: 'linear-gradient',
    from: { x: 0, y: 0 },
    to: { x: 1, y: 0 },
    stops: [{ offset: 0, color: '#ff0000ff' }, { offset: 1, color: '#0000ffff' }],
    units: 'bounds',
  };
  const onChange = vi.fn();
  const { getByRole, rerender } = renderWithIcons(
    <PaintField aria-label="Fill" subject="old" value={oldPaint} onChange={onChange} />,
  );
  fireEvent.click(getByRole('button', { name: 'Fill' }));
  rerender(<PaintField aria-label="Fill" subject="new" value={{ color: '#336699ff' }} onChange={onChange} />);
  fireEvent.click(getByRole('radio', { name: 'Linear' }));
  expect(onChange.mock.calls.at(-1)?.[0]).toMatchObject({
    kind: 'linear-gradient',
    stops: [expect.objectContaining({ color: '#336699ff' }), expect.anything()],
  });
});

test('image paint opacity fades the preview layer in every paint swatch', () => {
  const image = { kind: 'image', src: 'data:image/png;base64,AAAA', units: 'bounds', opacity: 0.25 } as const;
  const { container, getByRole } = render(
    <>
      <PaintField value={image} onChange={() => {}} aria-label="Chosen paint" />
      <PaintInput value="inherit" inherit={{ paint: image, onInherit: () => {} }} onChange={() => {}} />
      <FillStrokeSwatch fill={image} stroke={null} target="fill" onTargetChange={() => {}} onChange={() => {}} />
    </>,
  );
  for (const swatch of [swatchOf(container), getByRole('img', { name: /Inherits/ })]) {
    expect(getComputedStyle(swatch).backgroundImage).toContain('repeating-conic-gradient');
    const layer = getComputedStyle(swatch, '::before');
    expect(layer.backgroundImage).toContain('data:image/png');
    expect(layer.opacity).toBe('0.25');
  }
  const fill = container.querySelector('[data-slot="fill"] [aria-hidden="true"] > span')!;
  expect(getComputedStyle(fill).backgroundImage).toContain('data:image/png');
  expect(getComputedStyle(fill).opacity).toBe('0.25');
});
