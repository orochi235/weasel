import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NO_FILTER, type ReleaseIndexEntry } from '@shared/releases';
import type { ReloadStore } from '@shared/chunkReload';
import { PageBoundary } from '../PageBoundary';
import { ReleaseSection } from '../ReleaseSection';

const memory = (): ReloadStore => {
  const data = new Map<string, string>();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const failing = (error: Error): ReleaseIndexEntry => ({
  version: '1.9.4',
  date: '2026-09-14T00:00:00Z',
  shape: [],
  highlights: [],
  curated: false,
  load: () => Promise.reject(error),
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a release whose entries fail to load', () => {
  it('hands a missing chunk to the page boundary, which reloads once', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reload = vi.fn();
    render(
      <PageBoundary reload={reload} store={memory()}>
        <ReleaseSection
          release={failing(new TypeError('Failed to fetch dynamically imported module: /assets/release-1.9.4.js'))}
          lead
          target={false}
          filter={NO_FILTER}
          onTogglePackage={() => {}}
          onToggleTag={() => {}}
        />
      </PageBoundary>,
    );
    await waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
  });

  it('shows the failure rather than "Loading…" forever', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { findByRole, queryByText } = render(
      <PageBoundary reload={() => {}} store={memory()}>
        <ReleaseSection
          release={failing(new Error('network down'))}
          lead
          target={false}
          filter={NO_FILTER}
          onTogglePackage={() => {}}
          onToggleTag={() => {}}
        />
      </PageBoundary>,
    );
    expect((await findByRole('alert')).textContent).toContain('network down');
    expect(queryByText('Loading…')).toBeNull();
  });
});

describe('a release closed before its entries arrive', () => {
  it('shows them at once when reopened, without fetching again', async () => {
    let resolve!: (list: Awaited<ReturnType<ReleaseIndexEntry['load']>>) => void;
    const load = vi.fn(() => new Promise<Awaited<ReturnType<ReleaseIndexEntry['load']>>>((r) => (resolve = r)));
    const release: ReleaseIndexEntry = {
      version: '1.9.4',
      date: '2026-09-14T00:00:00Z',
      shape: [{ packages: ['core'], tags: ['new'], group: 'new' }],
      highlights: [],
      curated: false,
      load,
    };
    const { container } = render(
      <ReleaseSection release={release} lead target={false} filter={NO_FILTER} onTogglePackage={() => {}} onToggleTag={() => {}} />,
    );
    const details = container.querySelector('details')!;
    const toggle = (open: boolean) => act(() => {
      details.open = open;
      fireEvent(details, new Event('toggle'));
    });
    toggle(false);
    await act(async () => resolve([{ id: 'a', packages: ['core'], titleHtml: 'the change', bodyHtml: '', tags: ['new'], rank: 0, pick: false }]));
    toggle(true);
    expect(screen.getByText('the change')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(1);
  });
});
