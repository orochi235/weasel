import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Stoat } from './Stoat';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it('logs the wheel that makes the overview active in a production build, and each input once', () => {
  vi.stubEnv('NODE_ENV', 'production');
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches' });
  const main = view.container.querySelector('.stoat-stage canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const lines = () => [...log.children].map((row) => row.querySelector('code')!.textContent);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel']);
  fireEvent.wheel(overview, { deltaY: 10 });
  expect(lines()).toEqual(['wheel', 'wheel']);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel', 'wheel', 'wheel']);
});
