import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { createRecentColorsStore } from './recentColors';
import { RecentColorsProvider, useRecentColors } from './RecentColorsProvider';

let host: HTMLElement | undefined;
afterEach(() => host?.remove());

function Count() {
  return <span>{useRecentColors().length}</span>;
}

it('hydrates server markup with an empty list, then shows the colors the browser saved', async () => {
  const empty = createRecentColorsStore({ storage: null });
  host = document.createElement('div');
  host.innerHTML = renderToString(<RecentColorsProvider store={empty}><Count /></RecentColorsProvider>);
  document.body.append(host);
  const saved = new Map([['weasel:recent-colors', JSON.stringify(['#ff0000ff'])]]);
  const store = createRecentColorsStore({ storage: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v) } });
  const onRecoverableError = vi.fn();
  let root: ReturnType<typeof hydrateRoot> | undefined;
  await act(async () => {
    root = hydrateRoot(host!, <RecentColorsProvider store={store}><Count /></RecentColorsProvider>, { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(host.textContent).toBe('1');
  act(() => root!.unmount());
});
