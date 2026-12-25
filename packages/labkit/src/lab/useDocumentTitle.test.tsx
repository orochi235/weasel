import { act, renderHook } from '@testing-library/react';
import { createMemoryAdapter, type StorageAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from './Lab';
import { useDocumentTitle } from './useDocumentTitle';

beforeEach(() => {
  document.title = 'Page';
});

const titled = (title: string | undefined) =>
  renderHook(({ t }) => useDocumentTitle(t), { initialProps: { t: title } });

describe('useDocumentTitle', () => {
  it('shows the newest live claim, and puts the page title back after the last, A unmounted first', () => {
    const a = titled('Bench A');
    const b = titled('Bench B');
    expect(document.title).toBe('Bench B');
    a.unmount();
    expect(document.title).toBe('Bench B');
    b.unmount();
    expect(document.title).toBe('Page');
  });

  it('falls back to the older live claim when the newest goes first', () => {
    const a = titled('Bench A');
    const b = titled('Bench B');
    b.unmount();
    expect(document.title).toBe('Bench A');
    a.unmount();
    expect(document.title).toBe('Page');
  });

  it('updates a claim in place, shown only while it is the newest', () => {
    const a = titled('Bench A');
    const b = titled('Bench B');
    a.rerender({ t: 'Bench A2' });
    expect(document.title).toBe('Bench B');
    b.unmount();
    expect(document.title).toBe('Bench A2');
    a.rerender({ t: 'Bench A3' });
    expect(document.title).toBe('Bench A3');
    a.unmount();
    expect(document.title).toBe('Page');
  });

  it('claims nothing without a title, and lets go when it loses one', () => {
    const a = titled(undefined);
    expect(document.title).toBe('Page');
    a.rerender({ t: 'Bench' });
    expect(document.title).toBe('Bench');
    a.rerender({ t: undefined });
    expect(document.title).toBe('Page');
    a.unmount();
  });
});

describe('<Lab documentTitle>', () => {
  const stub: Instrument = {
    name: 'Stub',
    initialState: () => ({}),
    render: () => null,
  };
  /** A memory adapter whose `list` never answers, so the lab stays loading. */
  const loading = (): StorageAdapter => ({
    ...createMemoryAdapter(),
    list: () => new Promise(() => {}),
  });

  it('holds the title while a stored lab shows a custom fallback', () => {
    const { unmount } = renderWithIcons(
      <Lab
        instruments={[stub]}
        storageKey="title-fallback"
        storage={loading()}
        fallback={<p>loading</p>}
        documentTitle="Bench"
      />,
    );
    expect(document.title).toBe('Bench');
    unmount();
    expect(document.title).toBe('Page');
  });

  it('shows the newest of two labs, unmounted in either order', () => {
    const lab = (t: string) => <Lab instruments={[stub]} documentTitle={t} />;
    const first = renderWithIcons(lab('Bench A'));
    const second = renderWithIcons(lab('Bench B'));
    expect(document.title).toBe('Bench B');
    act(() => first.unmount());
    expect(document.title).toBe('Bench B');
    act(() => second.unmount());
    expect(document.title).toBe('Page');
  });
});
