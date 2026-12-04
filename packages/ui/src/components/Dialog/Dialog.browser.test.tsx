import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { OverlayPortalProvider } from '@weasel-js/ui/portal-host';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// The overlay portals into the nearest themed ancestor, found from an anchor
// that only exists after the first render. jsdom has no `inert`, so whether
// that first render leaves the page unusable is a browser question.

afterEach(cleanup);

function themedRoot(): HTMLElement {
  const root = document.createElement('div');
  root.id = 'root';
  root.dataset.wzlMode = 'light';
  document.body.append(root);
  return root;
}

function Composer({ initiallyOpen }: { initiallyOpen: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [clicks, setClicks] = useState(0);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      <Dialog open={open} onOpenChange={setOpen} title="Compose">
        <button onClick={() => setClicks((n) => n + 1)}>Inside {clicks}</button>
      </Dialog>
    </>
  );
}

test.each([
  ['mounted open', true],
  ['opened after mount', false],
])('a dialog %s inside a themed root takes clicks and focus', async (_, initiallyOpen) => {
  const root = themedRoot();
  try {
    renderWithIcons(<Composer initiallyOpen={initiallyOpen} />, { container: root });
    if (!initiallyOpen) await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    const dialog = screen.getByRole('dialog');
    expect(root.contains(dialog)).toBe(true);
    expect(dialog.closest('[inert]')).toBeNull();
    await vi.waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    await userEvent.click(screen.getByRole('button', { name: 'Inside 0' }));
    expect(screen.getByRole('button', { name: 'Inside 1' })).toBeTruthy();
  } finally {
    cleanup();
    root.remove();
  }
});

test('a dialog overlay starts its entry transparent, so it fades in', () => {
  const root = themedRoot();
  try {
    renderWithIcons(<Dialog open isEntering title="Compose">Body</Dialog>, { container: root });
    const overlay = document.querySelector<HTMLElement>('[data-weasel-overlay][data-entering]')!;
    expect(getComputedStyle(overlay).opacity).toBe('0');
  } finally {
    cleanup();
    root.remove();
  }
});

test.each([
  ['entry', 'isEntering'],
  ['exit', 'isExiting'],
] as const)('a contained dialog overlay is transparent through its %s, so it fades', (_, prop) => {
  const root = themedRoot();
  try {
    renderWithIcons(
      <OverlayPortalProvider container={root} contained>
        <Dialog open {...{ [prop]: true }} title="Compose">Body</Dialog>
      </OverlayPortalProvider>,
      { container: root },
    );
    const overlay = root.querySelector<HTMLElement>('[data-weasel-overlay][data-contained]');
    if (!overlay) throw new Error('no contained overlay');
    expect(getComputedStyle(overlay).opacity).toBe('0');
  } finally {
    cleanup();
    root.remove();
  }
});

test('a modal set by neither placement hook is centered in the window', () => {
  const root = themedRoot();
  try {
    renderWithIcons(
      <Dialog open onOpenChange={() => {}} title="Centered">
        <p>Body</p>
      </Dialog>,
      { container: root },
    );
    const box = screen.getByRole('dialog').parentElement!.getBoundingClientRect();
    expect(box.left + box.width / 2).toBeCloseTo(window.innerWidth / 2, -0.5);
    expect(box.top + box.height / 2).toBeCloseTo(window.innerHeight / 2, -0.5);
  } finally {
    cleanup();
    root.remove();
  }
});
