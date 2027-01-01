import '@weasel-js/theme/tokens.css';
import { act, cleanup, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { useState } from 'react';
import { OverlayPortalProvider } from '@weasel-js/ui/portal-host';
import { ToastRegion, type ToastRegionProps, createToastQueue } from '@weasel-js/ui/components/Toast';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// With view transitions on, a toast reaches the DOM only on the next rendered frame, which a
// loaded runner can withhold past findByRole's timeout. These tests measure layout, not motion.
beforeEach(() => {
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    query.includes('prefers-reduced-motion') ? ({ ...real(query), matches: true } as MediaQueryList) : real(query),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const hostStyle = document.createElement('style');
hostStyle.textContent =
  '.toast-host { position: absolute; left: 400px; top: 300px; width: 480px; height: 260px; }' +
  '.toast-host.narrow { width: 200px; }' +
  '.toast-moved { transform: translateZ(0); margin-top: 200px; height: 3000px; }';
document.head.append(hostStyle);

type Via = 'provider' | 'prop';

function Hosted({ via, narrow, ...props }: ToastRegionProps & { via: Via; narrow?: boolean }) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <div className={narrow ? 'toast-host narrow' : 'toast-host'} data-testid="host" ref={setHost}>
      {host &&
        (via === 'provider' ? (
          <OverlayPortalProvider container={host}>
            <ToastRegion {...props} />
          </OverlayPortalProvider>
        ) : (
          <ToastRegion {...props} portalContainer={host} />
        ))}
    </div>
  );
}

function within(inner: DOMRect, outer: DOMRect): boolean {
  return (
    inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom
  );
}

for (const via of ['provider', 'prop'] as const) {
  test(`a toast given a container by ${via} sits inside that container's box`, async () => {
    const queue = createToastQueue();
    renderWithIcons(<Hosted via={via} queue={queue} />);
    act(() => queue.add('info', 'Contained', { ttlMs: null }));

    const host = screen.getByTestId('host').getBoundingClientRect();
    const toast = (await screen.findByRole('alertdialog')).getBoundingClientRect();
    expect(toast.width).toBeGreaterThan(0);
    expect(within(toast, host)).toBe(true);
    // bottom-right: hugs the container's corner, not the viewport's.
    expect(host.right - toast.right).toBeCloseTo(16, 0);
    expect(host.bottom - toast.bottom).toBeCloseTo(16, 0);
    expect(screen.getByRole('region', { name: /notification/i }).parentElement).toBe(screen.getByTestId('host'));
  });
}

test('each placement anchors to its corner of the container', async () => {
  const queue = createToastQueue();
  renderWithIcons(<Hosted via="prop" queue={queue} placement="top-left" />);
  act(() => queue.add('info', 'Top left', { ttlMs: null }));
  const host = screen.getByTestId('host').getBoundingClientRect();
  const toast = (await screen.findByRole('alertdialog')).getBoundingClientRect();
  expect(toast.left - host.left).toBeCloseTo(16, 0);
  expect(toast.top - host.top).toBeCloseTo(16, 0);
});

test('with no container, the region joins its themed ancestor but stays fixed to the viewport corner', async () => {
  const queue = createToastQueue();
  renderWithIcons(
    <div className="toast-host" data-testid="themed" data-wzl-theme="default">
      <ToastRegion queue={queue} />
    </div>,
  );
  act(() => queue.add('info', 'Page level', { ttlMs: null }));
  const region = await screen.findByRole('region', { name: /notification/i });
  expect(screen.getByTestId('themed')).toContainElement(region);
  expect(getComputedStyle(region).position).toBe('fixed');
  const toast = (await screen.findByRole('alertdialog')).getBoundingClientRect();
  expect(window.innerWidth - toast.right).toBeCloseTo(16, 0);
  expect(window.innerHeight - toast.bottom).toBeCloseTo(16, 0);
});

test('a long unbroken title and description wrap inside a narrow container', async () => {
  const queue = createToastQueue();
  renderWithIcons(<Hosted via="prop" narrow queue={queue} />);
  const long = 'x'.repeat(120);
  act(() => queue.add('info', `report-${long}.pdf`, { ttlMs: null, description: `https://example.com/${long}` }));
  const toast = (await screen.findByRole('alertdialog')).getBoundingClientRect();
  const host = screen.getByTestId('host').getBoundingClientRect();
  // Wrapped this narrow, the toast is taller than the container and scrolls in it, so only its width is held.
  expect(toast.left).toBeGreaterThanOrEqual(host.left);
  expect(toast.right).toBeLessThanOrEqual(host.right);
  for (const text of [screen.getByText(/^report-/), screen.getByText(/^https:/)]) {
    expect(text.scrollWidth).toBeLessThanOrEqual(text.clientWidth);
  }
});

test('a stack taller than its container scrolls inside it, every dismiss button in reach', async () => {
  const queue = createToastQueue();
  renderWithIcons(<Hosted via="prop" queue={queue} />);
  act(() => {
    for (let i = 0; i < 8; i++) queue.add('danger', `Sticky ${i}`, { ttlMs: null, description: 'Stays until dismissed.' });
  });
  await screen.findAllByRole('alertdialog');
  const host = screen.getByTestId('host').getBoundingClientRect();
  const region = screen.getByRole('region', { name: /notification/i });
  const box = region.getBoundingClientRect();
  expect(box.top).toBeGreaterThanOrEqual(host.top - 0.5);
  expect(box.bottom).toBeLessThanOrEqual(host.bottom + 0.5);
  expect(region.scrollHeight).toBeGreaterThan(region.clientHeight);
  const dismiss = screen.getAllByRole('button', { name: 'Dismiss notification' });
  for (const button of [dismiss[0]!, dismiss.at(-1)!]) {
    button.scrollIntoView({ block: 'nearest' });
    const at = button.getBoundingClientRect();
    expect(at.top).toBeGreaterThanOrEqual(host.top);
    expect(at.bottom).toBeLessThanOrEqual(host.bottom);
  }
});

test('with no container, a transformed themed root in a scrolled page leaves the stack in the viewport corner', async () => {
  const queue = createToastQueue();
  renderWithIcons(
    <div className="toast-moved" data-testid="themed" data-wzl-theme="default">
      <ToastRegion queue={queue} />
    </div>,
  );
  window.scrollTo(0, 400);
  try {
    act(() => queue.add('info', 'Page level', { ttlMs: null }));
    const region = await screen.findByRole('region', { name: /notification/i });
    expect(screen.getByTestId('themed')).toContainElement(region);
    const toast = (await screen.findByRole('alertdialog')).getBoundingClientRect();
    const view = document.documentElement;
    expect(view.clientWidth - toast.right).toBeCloseTo(16, 0);
    expect(view.clientHeight - toast.bottom).toBeCloseTo(16, 0);
  } finally {
    window.scrollTo(0, 0);
  }
});


test('a viewport toast that arrives during a native modal takes focus and clicks inside it', async () => {
  const queue = createToastQueue();
  const retry = vi.fn();
  renderWithIcons(<><dialog data-testid="native"><button type="button">Close modal</button></dialog><ToastRegion queue={queue} /></>);
  const dialog = screen.getByTestId('native') as HTMLDialogElement;
  act(() => dialog.showModal());
  act(() => queue.add('danger', 'Export failed', { ttlMs: null, action: { label: 'Retry', onPress: retry } }));
  await expect.poll(() => dialog.contains(screen.getByText('Export failed'))).toBe(true);
  const button = screen.getByRole('button', { name: 'Retry' });
  button.focus();
  expect(button).toHaveFocus();
  await page.getByRole('button', { name: 'Retry' }).click();
  expect(retry).toHaveBeenCalledTimes(1);
  act(() => dialog.close());
});

test('a visible toast follows stacked native modals in open order and returns when they close', async () => {
  const queue = createToastQueue();
  renderWithIcons(
    <>
      <dialog data-testid="upper"><button type="button">Upper</button></dialog>
      <dialog data-testid="lower"><button type="button">Lower</button></dialog>
      <ToastRegion queue={queue} />
    </>,
  );
  const upper = screen.getByTestId('upper') as HTMLDialogElement;
  const lower = screen.getByTestId('lower') as HTMLDialogElement;
  act(() => queue.add('info', 'Still running', { id: 'running', ttlMs: null }));
  const toast = () => screen.getByText('Still running');
  const original = toast();
  const initialHost = original.closest('[role="region"]')?.parentElement?.parentElement;
  act(() => lower.showModal());
  await expect.poll(() => lower.contains(toast())).toBe(true);
  act(() => upper.showModal());
  await expect.poll(() => upper.contains(toast())).toBe(true);
  act(() => upper.close());
  await expect.poll(() => lower.contains(toast())).toBe(true);
  act(() => lower.close());
  await expect.poll(() => toast().closest('[role="region"]')?.parentElement?.parentElement).toBe(initialHost);
  expect(toast()).toBe(original);
  await page.getByRole('button', { name: /dismiss/i }).click();
  expect(screen.queryByText('Still running')).toBeNull();
});

test.each([false, true])('keeps a toast action usable over a kit dialog, contained: %s', async (contained) => {
  const queue = createToastQueue();
  const retry = vi.fn();
  const host = document.createElement('div');
  host.dataset.wzlPortalHost = '';
  host.style.cssText = 'position: relative; width: 320px; height: 280px;';
  document.body.append(host);
  try {
    renderWithIcons(
      <>
        <OverlayPortalProvider container={host} contained={contained}>
          <Dialog open title="Modal">Work in progress</Dialog>
        </OverlayPortalProvider>
        <ToastRegion queue={queue} />
      </>,
      { container: host },
    );
    act(() => queue.add('danger', 'Export failed', { ttlMs: null, action: { label: 'Retry', onPress: retry } }));
    const button = await screen.findByRole('button', { name: 'Retry' });
    if (contained) expect(button.closest('[data-contained]')).not.toBeNull();
    button.focus();
    expect(button).toHaveFocus();
    await page.getByRole('button', { name: 'Retry' }).click();
    expect(retry).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
    host.remove();
  }
});
