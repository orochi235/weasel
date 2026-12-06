import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PaintField } from '@weasel-js/ui/components/PaintField';
import { PaintInput } from '@weasel-js/ui/components/PaintInput';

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
