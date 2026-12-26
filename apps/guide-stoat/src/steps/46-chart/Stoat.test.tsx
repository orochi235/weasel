import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it('logs a press on the overview after work on the main canvas, in a build whose traces record only while watched', () => {
  // A production build: a canvas's trace records only while something watches it.
  vi.stubEnv('NODE_ENV', 'production');
  const view = render(<Stoat />);
  const main = view.container.querySelector<HTMLCanvasElement>('.stoat-stage canvas')!;
  const overview = view.container.querySelector<HTMLCanvasElement>('.stoat-overview canvas')!;
  const press = (canvas: HTMLCanvasElement) => {
    const at = { pointerId: 1, pointerType: 'mouse', isPrimary: true, clientX: 30, clientY: 30 };
    fireEvent.pointerDown(canvas, { ...at, button: 0, buttons: 1 });
    fireEvent.pointerUp(canvas, { ...at, button: 0, buttons: 0 });
  };
  press(main);
  press(main);
  const log = () => within(view.getByRole('list', { name: 'Dispatches from the active canvas', hidden: true }));
  // The press that makes the overview the active canvas is the first row its log shows.
  press(overview);
  expect(log().queryAllByRole('listitem', { hidden: true }).length).toBeGreaterThan(0);
});
