import '@weasel-js/theme/tokens.css';
import { cleanup, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { OverlayPortalProvider } from '@weasel-js/ui/portal-host';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

/** A themed box of the given size that stands in for the viewport, as a contained portal's root. */
function box(width: number, height: number, hooks: Record<string, string> = {}): HTMLElement {
  const root = document.createElement('div');
  root.dataset.wzlMode = 'light';
  root.style.position = 'relative';
  root.style.width = `${width}px`;
  root.style.height = `${height}px`;
  for (const [name, value] of Object.entries(hooks)) root.style.setProperty(name, value);
  document.body.append(root);
  return root;
}

function open(root: HTMLElement, dialog: ReactNode) {
  renderWithIcons(<OverlayPortalProvider container={root} contained>{dialog}</OverlayPortalProvider>, { container: root });
  return screen.getByRole('dialog').parentElement!;
}

test('a placement hook set to auto keeps the dialog inside its overlay', () => {
  const root = box(400, 200, { '--wzl-dialog-top': 'auto', '--wzl-dialog-left': 'auto' });
  try {
    const modal = open(root, <Dialog open title="Long"><p style={{ height: 600 }}>Body</p></Dialog>);
    const outer = root.getBoundingClientRect();
    const rect = modal.getBoundingClientRect();
    expect(rect.top).toBeGreaterThanOrEqual(outer.top);
    expect(rect.bottom).toBeLessThanOrEqual(outer.bottom);
  } finally {
    cleanup();
    root.remove();
  }
});

test('a dialog whose header and footer outgrow its overlay scrolls to its footer', () => {
  const root = box(400, 90);
  try {
    const modal = open(root, <Dialog open title="Confirm" footer={<button type="button">Delete</button>}>Body</Dialog>);
    const dialog = screen.getByRole('dialog');
    expect(modal.getBoundingClientRect().bottom).toBeLessThanOrEqual(root.getBoundingClientRect().bottom);
    dialog.scrollTop = dialog.scrollHeight;
    const footer = screen.getByRole('button', { name: 'Delete' }).getBoundingClientRect();
    expect(footer.bottom).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom + 0.5);
  } finally {
    cleanup();
    root.remove();
  }
});

test('a long unbroken title wraps and leaves the close button inside the dialog', () => {
  const root = box(320, 300);
  try {
    const modal = open(root, <Dialog open onOpenChange={() => {}} title={'export'.repeat(40)}>Body</Dialog>);
    const close = screen.getByRole('button', { name: 'Close dialog' }).getBoundingClientRect();
    expect(close.right).toBeLessThanOrEqual(modal.getBoundingClientRect().right);
  } finally {
    cleanup();
    root.remove();
  }
});

test('footer actions too wide for one line wrap inside the dialog', () => {
  const root = box(320, 400);
  try {
    const actions = ['Discard all changes', 'Keep editing for now', 'Save and close'];
    const modal = open(root, (
      <Dialog open title="Unsaved" footer={actions.map((a) => <button key={a} type="button">{a}</button>)}>Body</Dialog>
    ));
    const edge = modal.getBoundingClientRect();
    for (const name of actions) {
      const rect = screen.getByRole('button', { name }).getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(edge.left);
      expect(rect.right).toBeLessThanOrEqual(edge.right);
    }
  } finally {
    cleanup();
    root.remove();
  }
});

test('the body keeps one line visible when the header and footer fill the modal', () => {
  const root = box(400, 240);
  try {
    open(root, <Dialog open title="Confirm" footer={<button type="button">Delete</button>}>
      <div>Body content</div>
    </Dialog>);
    const dialog = screen.getByRole('dialog');
    const body = screen.getByText('Body content').parentElement!;
    const footer = screen.getByRole('button', { name: 'Delete' }).parentElement!;
    const header = screen.getByText('Confirm').parentElement!;
    root.style.height = `${header.offsetHeight + footer.offsetHeight + 8}px`;
    expect(body.clientHeight - parseFloat(getComputedStyle(body).paddingTop) - parseFloat(getComputedStyle(body).paddingBottom))
      .toBeGreaterThan(0);
    dialog.scrollTop = dialog.scrollHeight;
    expect(footer.getBoundingClientRect().bottom).toBeLessThanOrEqual(dialog.getBoundingClientRect().bottom + 0.5);
  } finally {
    cleanup();
    root.remove();
  }
});

test.each(['ltr', 'rtl'])('places a vertical %s dialog using physical dimensions', (dir) => {
  const root = box(400, 200, { '--wzl-dialog-top': '10%', '--wzl-dialog-left': '10%' });
  root.dir = dir;
  root.style.writingMode = 'vertical-rl';
  try {
    const rect = open(root, <Dialog open title="Preferences">Body</Dialog>).getBoundingClientRect();
    const outer = root.getBoundingClientRect();
    expect(rect.top - outer.top).toBeCloseTo(20);
    expect(dir === 'rtl' ? outer.right - rect.right : rect.left - outer.left).toBeCloseTo(40);
  } finally {
    cleanup();
    root.remove();
  }
});
