import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { DEV_SURFACES, DevRouteSurface, resolveDevRoute, useDevRoute, type DevRoute } from './devRouter';
import { withIcons as WithIcons } from './testIcons';

afterEach(() => {
  window.location.hash = '';
});

describe('resolveDevRoute', () => {
  const hashes = (hash: string) => resolveDevRoute(hash)?.hash ?? null;

  it('names a route the hash equals or continues past at a / or ?', () => {
    expect(hashes('#/dev/registry')).toBe('#/dev/registry');
    expect(hashes('#/dev/registry/core')).toBe('#/dev/registry');
    expect(hashes('#/dev/assets?id=1')).toBe('#/dev/assets');
    expect(hashes('#/dev/toolkits')).toBe('#/dev/toolkits');
  });

  it('names none for a hash that only shares a route as a prefix', () => {
    expect(hashes('#/dev/registry-old')).toBeNull();
    expect(hashes('#/dev/assets-backup')).toBeNull();
    expect(hashes('#/dev/toolkitsx')).toBeNull();
    expect(hashes('')).toBeNull();
  });

  it('sets only the inspector a density up', () => {
    expect(DEV_SURFACES.filter((r) => r.roomy).map((r) => r.hash)).toEqual(['#/dev/registry']);
  });
});

function Harness({ routes }: { routes: readonly DevRoute[] }) {
  const route = useDevRoute(routes);
  return (
    <WithIcons>
      <Suspense fallback={<p>loading</p>}>
        {route ? <DevRouteSurface route={route} /> : <p>drawing</p>}
      </Suspense>
    </WithIcons>
  );
}

async function go(hash: string): Promise<void> {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('DevRouteSurface', () => {
  it('shows a failed page in place, mounts the drawing on the way back, and loads afresh on a retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    let online = false;
    const load = vi.fn(() => online
      ? Promise.resolve({ default: () => <p>dev page</p> })
      : Promise.reject(new Error('Failed to fetch dynamically imported module')));
    const routes: DevRoute[] = [{ hash: '#/dev/flaky', load }];
    render(<Harness routes={routes} />);
    expect(screen.getByText('drawing')).toBeTruthy();

    await go('#/dev/flaky');
    expect(await screen.findByText('This page could not be loaded.')).toBeTruthy();

    await go('#/');
    expect(screen.getByText('drawing')).toBeTruthy();

    await go('#/dev/flaky');
    expect(await screen.findByText('This page could not be loaded.')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);

    online = true;
    await act(async () => screen.getByRole('button', { name: 'Try again' }).click());
    expect(await screen.findByText('dev page')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(3);
  });
});
