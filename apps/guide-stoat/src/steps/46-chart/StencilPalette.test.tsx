import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { StencilPalette } from './StencilPalette';
import { STENCILS } from './stencils';

function mount() {
  const ingest = vi.fn(() => true);
  render(<StencilPalette canvas={{ ingest } as unknown as SceneCanvasApi} />);
  const cells = screen.getAllByRole('gridcell');
  return { ingest, cells };
}

it('steps the way the strip runs: under right-to-left text, Left goes to the next stencil', () => {
  const { cells } = mount();
  const last = STENCILS.length - 1;
  // jsdom inherits no `direction`, so each cell is given it.
  for (const cell of cells) cell.style.direction = 'rtl';
  cells[0].focus();
  const press = (key: string) => {
    fireEvent.keyDown(document.activeElement!, { key });
    return cells.indexOf(document.activeElement as HTMLElement);
  };
  expect(press('ArrowLeft')).toBe(1);
  expect(press('ArrowRight')).toBe(0);
  expect(press('End')).toBe(last);
  expect(press('Home')).toBe(0);
  for (const cell of cells) cell.style.direction = 'ltr';
  expect(press('ArrowRight')).toBe(1);
});
