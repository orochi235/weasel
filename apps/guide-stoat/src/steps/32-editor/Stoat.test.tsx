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
  expect(log.textContent).toContain('clearSelection');
  expect(log.children.length).toBeLessThan(before);
});
