import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { useState } from 'react';
import { Dialog } from './Dialog';

function Closable() {
  const [open, setOpen] = useState(true);
  return <Dialog open={open} onOpenChange={setOpen} title="X">body</Dialog>;
}

describe('Dialog', () => {
  it('renders nothing when open is false', () => {
    renderWithIcons(<Dialog open={false} title="X">body</Dialog>);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders title and body when open', () => {
    renderWithIcons(<Dialog open title="Preferences">body content</Dialog>);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Preferences')).toBeTruthy();
    expect(screen.getByText('body content')).toBeTruthy();
  });

  it('puts its grade and tint on the modal box', () => {
    renderWithIcons(<Dialog open title="Delete" grade="danger" tint={0} role="alertdialog">body</Dialog>);
    const modal = screen.getByRole('alertdialog').parentElement!;
    expect(modal.dataset.grade).toBe('danger');
    expect(modal.style.getPropertyValue('--wzl-tint')).toBe('var(--wzl-swatch-fuchsia)');
  });

  it('puts its description on the element with the dialog role, inline or not', () => {
    for (const inline of [false, true]) {
      const { unmount } = renderWithIcons(
        <Dialog open inline={inline} role="alertdialog" title="Delete this layer?" aria-describedby="warn">
          <p id="warn">It cannot be undone.</p>
        </Dialog>,
      );
      const dialog = screen.getByRole('alertdialog', { name: 'Delete this layer?' });
      expect(dialog.getAttribute('aria-describedby')).toBe('warn');
      unmount();
    }
  });

  it('draws inline where it is rendered, whatever open says, with its close reporting through onOpenChange', () => {
    const onOpenChange = vi.fn();
    const { container } = renderWithIcons(
      <div data-testid="host">
        <Dialog inline open={false} onOpenChange={onOpenChange} title="Preview" footer={<span>foot</span>}>body</Dialog>
      </div>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Preview' });
    expect(screen.getByTestId('host')).toContainElement(dialog);
    expect(container.querySelector('[data-weasel-overlay]')).toBeNull();
    expect(screen.getByText('foot')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders the footer slot when provided', () => {
    renderWithIcons(<Dialog open title="X" footer={<button type="button">OK</button>}>body</Dialog>);
    expect(screen.getByRole('button', { name: 'OK' })).toBeTruthy();
  });

  it('shows the close button when onOpenChange is wired and fires it', () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Dialog open onOpenChange={onOpenChange} title="X">body</Dialog>);
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('closes via Escape', () => {
    renderWithIcons(<Closable />);
    const dialog = screen.getByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves focus where it is when an inline dialog mounts beside it', () => {
    const view = (preview: boolean) => (
      <>
        <input aria-label="Name" />
        {preview && <Dialog inline title="Preview">body</Dialog>}
      </>
    );
    const { rerender } = renderWithIcons(view(false));
    const input = screen.getByRole('textbox', { name: 'Name' });
    input.focus();
    rerender(view(true));
    expect(screen.getByRole('dialog', { name: 'Preview' })).toBeTruthy();
    expect(document.activeElement).toBe(input);
  });

  it('offers no close button inline with nothing to close it', () => {
    renderWithIcons(<Dialog inline title="Preview" showCloseButton>body</Dialog>);
    expect(screen.queryByRole('button', { name: 'Close dialog' })).toBeNull();
  });
});
