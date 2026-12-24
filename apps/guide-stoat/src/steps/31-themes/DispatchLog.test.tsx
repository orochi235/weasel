import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it.each(['development', 'production'])('logs the active canvas alone, with the press that made it active, in a %s build', (env) => {
  vi.stubEnv('NODE_ENV', env);
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  const [main, overview] = view.container.querySelectorAll('canvas');
  const press = (canvas: HTMLCanvasElement) => {
    const at = { button: 0, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, at);
  };
  press(main);
  press(main);
  const before = log.children.length;
  expect(before).toBeGreaterThan(1);
  press(overview);
  // The overview's own press, and none of the main canvas's rows.
  const over = log.children.length;
  expect(log.textContent).toContain('clearSelection');
  expect(over).toBeLessThan(before);
  press(main);
  // The main canvas's rows again, with the press that returned to it on top.
  expect(log.children.length).toBe(before + over);
});
