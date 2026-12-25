import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it('logs only the active canvas, with the press that made it active, in a production build', () => {
  vi.stubEnv('NODE_ENV', 'production');
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const main = view.container.querySelector<HTMLCanvasElement>('.stoat-stage canvas')!;
  const press = (canvas: Element) => {
    const at = { button: 0, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, at);
  };
  press(main);
  press(main);
  const before = log.children.length;
  expect(before).toBeGreaterThan(1);
  press(overview);
  expect(log.children.length).toBeGreaterThan(0);
  expect(log.children.length).toBeLessThan(before);
});
