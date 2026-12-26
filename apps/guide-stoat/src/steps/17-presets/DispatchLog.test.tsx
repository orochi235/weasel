import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  localStorage.clear();
});

it.each(['development', 'production'])('logs the wheel that makes the overview active, in a %s build', (env) => {
  vi.stubEnv('NODE_ENV', env);
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches from the active canvas' });
  const main = view.container.querySelector('.stoat-stage canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const lines = () => [...log.children].map((row) => row.querySelector('code')!.textContent);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel']);
  // The overview's wheel both activates it and pans it, so its row is there however fast the log switches.
  fireEvent.wheel(overview, { deltaY: 10 });
  expect(lines()).toEqual(['wheel']);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel', 'wheel']);
});
