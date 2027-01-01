import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, fireEvent, act, cleanup } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Dialog } from '../Dialog';
import { OverlayPortalProvider } from '../../overlays/portalHost';
import { ToastRegion } from './Toast';
import { createToastQueue } from './queue';

describe('ToastRegion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders queued toasts inside a landmark region', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => q.add('success', 'Saved', { description: 'All changes stored' }));
    expect(screen.getByRole('region', { name: /notification/i })).toBeTruthy();
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(screen.getByText('All changes stored')).toBeTruthy();
  });

  it('is a landmark F6 reaches once a toast arrives', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    const origin = document.body.appendChild(document.createElement('button'));
    origin.focus();
    act(() => q.add('info', 'Reachable', { ttlMs: null }));
    act(() => { fireEvent.keyDown(origin, { key: 'F6' }); });
    const region = screen.getByRole('region', { name: /notification/i });
    expect(region.contains(document.activeElement)).toBe(true);
    origin.remove();
  });

  it('dismisses via the close button', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => q.add('info', 'Ephemeral'));
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText('Ephemeral')).toBeNull();
  });

  it('runs its action and goes, the dismiss button running none', () => {
    const q = createToastQueue();
    const onPress = vi.fn();
    renderWithIcons(<ToastRegion queue={q} />);
    const add = () => act(() => q.add('info', 'Moved', { ttlMs: null, action: { label: 'Undo', onPress } }));
    add();
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(onPress).not.toHaveBeenCalled();
    add();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Moved')).toBeNull();
  });

  it('auto-dismisses after the default ttl', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => q.add('info', 'Timed'));
    expect(screen.getByText('Timed')).toBeTruthy();
    act(() => vi.advanceTimersByTime(8100));
    expect(screen.queryByText('Timed')).toBeNull();
  });

  it('keeps sticky toasts (ttlMs null) indefinitely', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => q.add('danger', 'Sticky', { ttlMs: null }));
    act(() => vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Sticky')).toBeTruthy();
  });

  it('stacks multiple toasts and grades them', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => {
      q.add('info', 'one', { ttlMs: null });
      q.add('warn', 'two', { ttlMs: null });
    });
    expect(screen.getByText('one')).toBeTruthy();
    expect(screen.getByText('two')).toBeTruthy();
    const toastEl = screen.getByText('two').closest('[class*="toast"]');
    expect(toastEl?.getAttribute('data-grade')).toBe('warn');
  });

  it('orders toasts newest-first in the DOM, so corner CSS keeps the newest at the edge', () => {
    const q = createToastQueue();
    renderWithIcons(<ToastRegion queue={q} />);
    act(() => {
      q.add('info', 'one', { ttlMs: null });
      q.add('info', 'two', { ttlMs: null });
    });
    const items = screen.getAllByRole('alertdialog');
    expect(items[0].textContent).toContain('two');
    expect(items[1].textContent).toContain('one');
  });
});

describe('ToastRegion given a container', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup() {
    const q = createToastQueue();
    const host = document.body.appendChild(document.createElement('div'));
    renderWithIcons(<ToastRegion queue={q} portalContainer={host} />);
    return { q, host };
  }

  it('renders the region inside the container', () => {
    const { q, host } = setup();
    act(() => q.add('info', 'Inside', { ttlMs: null }));
    expect(screen.getByRole('region', { name: /notification/i }).parentElement).toBe(host);
    expect(host.textContent).toContain('Inside');
  });

  it('dismisses via the close button and auto-dismisses after the ttl', () => {
    const { q } = setup();
    act(() => {
      q.add('info', 'Clicked', { ttlMs: null });
      q.add('info', 'Timed');
    });
    fireEvent.click(screen.getAllByRole('button', { name: /dismiss/i })[1]);
    expect(screen.queryByText('Clicked')).toBeNull();
    act(() => vi.advanceTimersByTime(8100));
    expect(screen.queryByText('Timed')).toBeNull();
    expect(screen.queryByRole('region', { name: /notification/i })).toBeNull();
  });

  it('pauses the timers while hovered', () => {
    const { q } = setup();
    act(() => q.add('info', 'Held'));
    fireEvent.pointerEnter(screen.getByRole('region', { name: /notification/i }));
    act(() => vi.advanceTimersByTime(20_000));
    expect(screen.getByText('Held')).toBeTruthy();
    fireEvent.pointerLeave(screen.getByRole('region', { name: /notification/i }));
    act(() => vi.advanceTimersByTime(8100));
    expect(screen.queryByText('Held')).toBeNull();
  });

  it('forgets a hover that ended with the last toast closing under the pointer', () => {
    const { q } = setup();
    act(() => q.add('info', 'First', { ttlMs: null }));
    fireEvent.pointerEnter(screen.getByRole('region', { name: /notification/i }), { pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByRole('region', { name: /notification/i })).toBeNull();

    // The region left from under the pointer, so no pointerleave: the next move ends the hover.
    fireEvent.pointerOver(document.body, { pointerType: 'mouse' });
    act(() => q.add('info', 'Second'));
    // Focus passing through the stack re-reads the pause state.
    act(() => screen.getByRole('button', { name: /dismiss/i }).focus());
    act(() => screen.getByRole('button', { name: /dismiss/i }).blur());
    act(() => vi.advanceTimersByTime(8100));
    expect(screen.queryByText('Second')).toBeNull();
  });

  it('is a landmark F6 reaches', () => {
    const { q } = setup();
    const origin = document.body.appendChild(document.createElement('button'));
    origin.focus();
    act(() => q.add('info', 'Reachable', { ttlMs: null }));
    act(() => { fireEvent.keyDown(origin, { key: 'F6' }); });
    const region = screen.getByRole('region', { name: /notification/i });
    expect(region.contains(document.activeElement)).toBe(true);
    origin.remove();
  });

  it('returns focus to where it came from when the last toast closes', () => {
    const { q } = setup();
    const origin = document.body.appendChild(document.createElement('button'));
    origin.focus();
    act(() => q.add('info', 'Focused', { ttlMs: null }));
    act(() => screen.getByRole('button', { name: /dismiss/i }).focus());
    fireEvent.click(screen.getByRole('button', { name: /dismiss/i }));
    expect(document.activeElement).toBe(origin);
  });
});

it('consumes a toast action while its dismissal transition is pending', () => {
  const queue = createToastQueue();
  const onPress = vi.fn();
  renderWithIcons(<ToastRegion queue={queue} />);
  act(() => queue.add('info', 'Moved', { ttlMs: null, action: { label: 'Undo', onPress } }));
  const updates: Array<() => void> = [];
  const transition = vi.fn((update: () => void) => {
    updates.push(update);
    return { ready: Promise.resolve(), finished: Promise.resolve() };
  });
  Object.defineProperty(document, 'startViewTransition', { configurable: true, value: transition });
  try {
    const undo = screen.getByRole('button', { name: 'Undo' });
    fireEvent.click(undo);
    fireEvent.click(undo);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(updates).toHaveLength(1);
  } finally {
    Reflect.deleteProperty(document, 'startViewTransition');
    act(() => { for (const update of updates) update(); });
  }
});


it('keeps the original dismiss timer as a viewport toast moves into a contained dialog', () => {
  vi.useFakeTimers();
  const host = document.createElement('div');
  host.dataset.wzlPortalHost = '';
  document.body.append(host);
  const queue = createToastQueue();
  const setup = (open: boolean) => (
    <>
      <OverlayPortalProvider container={host} contained>
        {open && <Dialog open title="Modal">Work continues</Dialog>}
      </OverlayPortalProvider>
      <ToastRegion queue={queue} />
    </>
  );
  try {
    const { rerender } = renderWithIcons(setup(false), { container: host });
    act(() => queue.add('info', 'Timed toast', { ttlMs: 1000 }));
    const title = screen.getByText('Timed toast');
    act(() => vi.advanceTimersByTime(600));
    rerender(setup(true));
    expect(screen.getByText('Timed toast')).toBe(title);
    expect(title.closest('[data-contained]')).not.toBeNull();
    act(() => vi.advanceTimersByTime(400));
    expect(screen.queryByText('Timed toast')).toBeNull();
  } finally {
    cleanup();
    host.remove();
    vi.useRealTimers();
  }
});
