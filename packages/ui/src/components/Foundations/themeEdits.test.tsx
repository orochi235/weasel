import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { expect, it } from 'vitest';
import { useThemeEdits } from './themeEdits.story';

function Gallery() {
  const root = useRef<HTMLDivElement | null>(null);
  const edits = useThemeEdits(root);
  return <div ref={root} data-testid="edits">{edits}</div>;
}

it('counts a style that can reach the gallery, and none written on a control beside it', async () => {
  render(
    <div data-testid="around">
      <input data-testid="slider" />
      <Gallery />
      <div data-testid="scope" />
    </div>,
  );
  await act(async () => {});
  const count = () => Number(screen.getByTestId('edits').textContent);
  const after = async (change: () => void) => {
    const was = count();
    await act(async () => change());
    return count() - was;
  };
  expect(await after(() => screen.getByTestId('slider').style.setProperty('--slider-fill', '40%'))).toBe(0);
  expect(await after(() => screen.getByTestId('around').style.setProperty('--wzl-fg', '#123456'))).toBeGreaterThan(0);
  expect(await after(() => { document.documentElement.className = 'other'; })).toBeGreaterThan(0);
  document.documentElement.removeAttribute('class');
  await act(async () => {});
  // A provider anywhere restamps its own element.
  expect(await after(() => screen.getByTestId('scope').setAttribute('data-wzl-mode', 'light'))).toBeGreaterThan(0);
});
