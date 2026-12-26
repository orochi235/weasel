import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it.each(['development', 'production'])('logs the press that makes the overview active, in a %s build', (env) => {
  vi.stubEnv('NODE_ENV', env);
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  const main = view.container.querySelector('.stoat-stage canvas') as HTMLCanvasElement;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const press = (canvas: HTMLCanvasElement) => {
    const at = { button: 0, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, at);
  };
  const rows = () => [...log.children].map((row) => row.querySelector('p')!.textContent);
  press(main);
  const mainRows = rows();
  expect(mainRows.join()).toContain('clearSelection');
  press(overview);
  // The overview's own press, recorded before the log switched to its trace.
  expect(rows().join()).toContain('clearSelection');
  press(main);
  expect(rows()).toEqual([...mainRows, ...mainRows].slice(0, 5));
});
