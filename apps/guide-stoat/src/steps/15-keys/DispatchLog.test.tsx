import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

function open() {
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  const main = view.container.querySelector('.stoat-stage canvas') as HTMLCanvasElement;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const press = (canvas: HTMLCanvasElement) => {
    const at = { button: 0, clientX: 0, clientY: 0, pointerId: 1, isPrimary: true };
    fireEvent.pointerDown(canvas, { ...at, buttons: 1 });
    fireEvent.pointerUp(canvas, at);
  };
  // Q is bound to nothing, so each stroke is a record the log drops: more of them than the trace's ring of 200 holds.
  const strayKeys = (canvas: HTMLCanvasElement) => {
    canvas.focus();
    for (let i = 0; i < 250; i++) {
      fireEvent.keyDown(canvas, { key: 'q', code: 'KeyQ' });
      fireEvent.keyUp(canvas, { key: 'q', code: 'KeyQ' });
    }
  };
  const rows = () => [...log.children].map((row) => row.querySelector('p')!.textContent);
  return { log, main, overview, press, strayKeys, rows };
}

it.each(['development', 'production'])('keeps a match listed under more unmatched input than the trace holds, in a %s build', (env) => {
  vi.stubEnv('NODE_ENV', env);
  const { main, press, strayKeys, rows } = open();
  press(main);
  const before = rows();
  expect(before.join()).toContain('clearSelection');
  strayKeys(main);
  expect(rows()).toEqual(before);
});

it('keeps each canvas its own matches while the other is active', () => {
  const { main, overview, press, strayKeys, rows } = open();
  press(main);
  const mainRows = rows();
  expect(mainRows.join()).toContain('clearSelection');
  press(overview);
  strayKeys(overview);
  expect(rows().length).toBeGreaterThan(0);
  press(main);
  // The press that came back, on top of what the main canvas had before.
  expect(rows()).toEqual([...mainRows, ...mainRows].slice(0, 5));
});
