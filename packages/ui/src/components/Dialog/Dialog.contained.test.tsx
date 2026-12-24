import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { Button, DialogTrigger } from 'react-aria-components';
import { renderWithIcons } from '../../testing/withIcons';
import { OverlayPortalProvider } from '../../overlays/portalHost';
import { Dialog } from './Dialog';
import { inertOutside } from './ContainedModal';

/** A page with chrome outside a box that stands in for the viewport, the way a workshop holds one story. */
function Page({ open, onOpenChange, keep, handleTab }: { open: boolean; onOpenChange?: (open: boolean) => void; keep?: (el: Element) => boolean; handleTab?: boolean }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <button type="button">chrome</button>
      <div ref={setBox} data-testid="box">
        <div data-testid="story">
          <button type="button">trigger</button>
        </div>
        {box ? (
          <OverlayPortalProvider container={box} contained>
            <Dialog open={open} onOpenChange={onOpenChange} title="Prefs"
              {...(keep ? { dismissable: true, shouldCloseOnInteractOutside: keep } : {})}>
              <button type="button" onKeyDown={(event) => {
                if (handleTab && event.key === 'Tab') event.preventDefault();
              }}>inside</button>
            </Dialog>
          </OverlayPortalProvider>
        ) : null}
      </div>
    </>
  );
}

describe('Dialog in a contained portal', () => {
  it('portals into the box, and makes inert what the box holds but nothing outside it', () => {
    renderWithIcons(<Page open />);
    const dialog = screen.getByRole('dialog', { name: 'Prefs' });
    expect(screen.getByTestId('box')).toContainElement(dialog);
    expect(screen.getByTestId('story').hasAttribute('inert')).toBe(true);
    expect(screen.getByRole('button', { name: 'chrome', hidden: true }).closest('[inert]')).toBeNull();
    expect(document.querySelectorAll('[aria-hidden="true"]:not(svg)')).toHaveLength(0);
    expect(dialog.closest('[inert]')).toBeNull();
  });

  it('leaves the page free to scroll', () => {
    renderWithIcons(<Page open />);
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on Escape and gives the box back', () => {
    const onOpenChange = vi.fn();
    const { rerender } = renderWithIcons(<Page open onOpenChange={onOpenChange} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'inside' }), { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    act(() => rerender(<Page open={false} onOpenChange={onOpenChange} />));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('story').hasAttribute('inert')).toBe(false);
  });

  it('closes on a press outside only where shouldCloseOnInteractOutside allows', async () => {
    const onOpenChange = vi.fn();
    const { rerender } = renderWithIcons(<Page open keep={() => false} onOpenChange={onOpenChange} />);
    await userEvent.click(document.querySelector('[data-contained]')!);
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(<Page open keep={() => true} onOpenChange={onOpenChange} />);
    await userEvent.click(document.querySelector('[data-contained]')!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('leaves a press outside its root alone, even where shouldCloseOnInteractOutside allows one', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Page open keep={() => true} onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'chrome' }));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('opens with focus on the dialog itself, as the portaled dialog does', () => {
    renderWithIcons(<Page open />);
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Prefs' }));
  });

  it('lets focus go to the page outside its root, and keeps Tab cycling inside the dialog', async () => {
    renderWithIcons(<Page open onOpenChange={() => {}} />);
    const inside = screen.getByRole('button', { name: 'inside' });
    const close = screen.getByRole('button', { name: 'Close dialog' });
    act(() => inside.focus());
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(inside);
    const chrome = screen.getByRole('button', { name: 'chrome' });
    act(() => chrome.focus());
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(document.activeElement).toBe(chrome);
  });

  it('keeps focus on a control that handles Tab', () => {
    renderWithIcons(<Page open handleTab />);
    const inside = screen.getByRole('button', { name: 'inside' });
    act(() => inside.focus());
    fireEvent.keyDown(inside, { key: 'Tab' });
    expect(document.activeElement).toBe(inside);
  });

  it('closes from its own close button', () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Page open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('opens from an enclosing DialogTrigger when given no open', () => {
    function Triggered() {
      const [box, setBox] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setBox}>
          {box ? (
            <OverlayPortalProvider container={box} contained>
              <DialogTrigger>
                <Button>open</Button>
                <Dialog title="Prefs"><button type="button">inside</button></Dialog>
              </DialogTrigger>
            </OverlayPortalProvider>
          ) : null}
        </div>
      );
    }
    renderWithIcons(<Triggered />);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'open' }));
    expect(screen.getByRole('dialog', { name: 'Prefs' })).toBeTruthy();
  });

  it('keeps the box inert while a dialog stacked on it stays open after the one under it closes', () => {
    function Stacked({ first, second }: { first: boolean; second: boolean }) {
      const [box, setBox] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setBox}>
          <div data-testid="story"><button type="button">trigger</button></div>
          {box ? (
            <OverlayPortalProvider container={box} contained>
              <Dialog open={first} title="First"><button type="button">one</button></Dialog>
              <Dialog open={second} title="Second"><button type="button">two</button></Dialog>
            </OverlayPortalProvider>
          ) : null}
        </div>
      );
    }
    const { rerender } = renderWithIcons(<Stacked first second={false} />);
    act(() => rerender(<Stacked first second />));
    act(() => rerender(<Stacked first={false} second />));
    expect(screen.getByTestId('story').hasAttribute('inert')).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Second' }).closest('[inert]')).toBeNull();
    act(() => rerender(<Stacked first={false} second={false} />));
    expect(screen.getByTestId('story').hasAttribute('inert')).toBe(false);
  });
});

describe('Dialog in a contained portal, given ModalOverlay props', () => {
  it('puts them on its overlay as the portal path does', () => {
    function Styled() {
      const [box, setBox] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setBox}>
          {box ? (
            <OverlayPortalProvider container={box} contained>
              <Dialog open isExiting data-testid="overlay" title="Prefs"
                style={({ isExiting }) => ({ opacity: isExiting ? 0.5 : 1 })}>
                <button type="button">inside</button>
              </Dialog>
            </OverlayPortalProvider>
          ) : null}
        </div>
      );
    }
    renderWithIcons(<Styled />);
    const overlay = screen.getByTestId('overlay');
    expect(overlay.hasAttribute('data-contained')).toBe(true);
    expect(overlay.hasAttribute('data-exiting')).toBe(true);
    expect(overlay.style.opacity).toBe('0.5');
  });

  it('warns about the ones it cannot honor', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Animated() {
      const [box, setBox] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setBox}>
          {box ? (
            <OverlayPortalProvider container={box} contained>
              <Dialog open onExit={() => {}} title="Prefs"><button type="button">inside</button></Dialog>
            </OverlayPortalProvider>
          ) : null}
        </div>
      );
    }
    renderWithIcons(<Animated />);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('ignores onExit'));
    warn.mockRestore();
  });
});

describe('inertOutside', () => {
  it('makes inert what joins the root while it holds, but not an overlay', async () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    root.append(keep);
    document.body.append(root);
    const release = inertOutside(root, keep);
    const late = document.createElement('div');
    const overlay = document.createElement('div');
    overlay.setAttribute('data-weasel-overlay', '');
    root.append(late, overlay);
    await waitFor(() => expect(late.hasAttribute('inert')).toBe(true));
    expect(overlay.hasAttribute('inert')).toBe(false);
    release();
    expect(late.hasAttribute('inert')).toBe(false);
    root.remove();
  });

  it('updates overlay stacking when a sibling moves across the modal', async () => {
    const root = document.createElement('div');
    const keep = root.appendChild(document.createElement('div'));
    const overlay = document.createElement('div');
    overlay.setAttribute('data-weasel-overlay', '');
    const release = inertOutside(root, keep);
    try {
      root.prepend(overlay);
      await waitFor(() => expect(overlay).toHaveAttribute('inert'));
      root.append(overlay);
      await waitFor(() => expect(overlay).not.toHaveAttribute('inert'));
    } finally {
      release();
    }
  });

  it('makes new siblings inert inside an iframe', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument!;
    const keep = doc.body.appendChild(doc.createElement('div'));
    const release = inertOutside(doc.body, keep);
    try {
      const toolbar = doc.body.appendChild(doc.createElement('button'));
      await waitFor(() => expect(toolbar).toHaveAttribute('inert'));
    } finally {
      release();
      frame.remove();
    }
  });

  it('leaves live an overlay already after the kept one, as one opened in the same render', () => {
    const root = document.createElement('div');
    const [lower, upper] = [0, 1].map(() => {
      const el = document.createElement('div');
      el.setAttribute('data-weasel-overlay', '');
      return el;
    });
    root.append(lower, upper);
    const releaseLower = inertOutside(root, lower);
    const releaseUpper = inertOutside(root, upper);
    expect(upper.hasAttribute('inert')).toBe(false);
    expect(lower.hasAttribute('inert')).toBe(true);
    releaseUpper();
    releaseLower();
  });

  it('frees an element moved out of the root while it holds', async () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    const toolbar = document.createElement('div');
    root.append(keep, toolbar);
    document.body.append(root);
    const release = inertOutside(root, keep);
    expect(toolbar.hasAttribute('inert')).toBe(true);
    document.body.append(toolbar);
    await waitFor(() => expect(toolbar.hasAttribute('inert')).toBe(false));
    root.append(toolbar);
    await waitFor(() => expect(toolbar.hasAttribute('inert')).toBe(true));
    release();
    expect(toolbar.hasAttribute('inert')).toBe(false);
    root.remove();
    toolbar.remove();
  });

  it('leaves alone what was inert before it', () => {
    const root = document.createElement('div');
    const keep = document.createElement('div');
    const before = document.createElement('div');
    before.setAttribute('inert', '');
    root.append(keep, before);
    inertOutside(root, keep)();
    expect(before.hasAttribute('inert')).toBe(true);
  });
});
