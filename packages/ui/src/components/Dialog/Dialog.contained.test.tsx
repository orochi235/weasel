import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { Button, DialogTrigger, Popover } from 'react-aria-components';
import { renderWithIcons } from '../../testing/withIcons';
import { OverlayPortalProvider } from '../../overlays/portalHost';
import { Dialog } from './Dialog';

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
            <Dialog open={open} onOpenChange={onOpenChange} title="Prefs" id="contained-prefs"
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
    expect(document.getElementById('contained-prefs')).toBe(dialog.closest('[data-contained]'));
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

  it('dismisses only the top dialog and keeps the box inert while it remains open', () => {
    const closeFirst = vi.fn();
    const closeSecond = vi.fn();
    function Stacked({ first, second }: { first: boolean; second: boolean }) {
      const [box, setBox] = useState<HTMLDivElement | null>(null);
      return (
        <div ref={setBox}>
          <div data-testid="story"><button type="button">trigger</button></div>
          {box ? (
            <OverlayPortalProvider container={box} contained>
              <Dialog open={first} title="First" onOpenChange={closeFirst}><button type="button">one</button></Dialog>
              <Dialog open={second} title="Second" onOpenChange={closeSecond}><button type="button">two</button></Dialog>
            </OverlayPortalProvider>
          ) : null}
        </div>
      );
    }
    const { rerender } = renderWithIcons(<Stacked first second={false} />);
    act(() => rerender(<Stacked first second />));
    fireEvent.keyDown(screen.getByRole('button', { name: 'two' }), { key: 'Escape' });
    expect(closeSecond).toHaveBeenCalledWith(false);
    expect(closeFirst).not.toHaveBeenCalled();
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

it.each([false, true])('dismisses the focused dialog when separate roots open in either order (%s)', (firstLast) => {
  const closeFirst = vi.fn();
  const closeSecond = vi.fn();
  const view = (first: boolean, second: boolean) => (
    <>
      <div data-testid="first"><Page open={first} onOpenChange={closeFirst} /></div>
      <div data-testid="second"><Page open={second} onOpenChange={closeSecond} /></div>
    </>
  );
  const { rerender } = renderWithIcons(view(!firstLast, firstLast));
  rerender(view(true, true));
  const inside = screen.getByTestId('first').querySelector('[role="dialog"] button:not([aria-label])')!;
  fireEvent.keyDown(inside, { key: 'Escape' });
  expect(closeFirst).toHaveBeenCalledWith(false);
  expect(closeSecond).not.toHaveBeenCalled();
});

it('keeps a nested dialog closed and hosts an open React Aria popover inside the kept tree', async () => {
  const close = vi.fn();
  function Preview() {
    const [root, setRoot] = useState<HTMLDivElement | null>(null);
    return <div ref={setRoot}>{root && (
      <OverlayPortalProvider container={root} contained>
        <Dialog open title="Preferences" dismissable onOpenChange={close}>
          <Dialog title="Confirmation" onOpenChange={() => {}}>confirm</Dialog>
          <DialogTrigger defaultOpen>
            <Button>Show options</Button>
            <Popover><button type="button" data-testid="option">Option</button></Popover>
          </DialogTrigger>
        </Dialog>
      </OverlayPortalProvider>
    )}</div>;
  }
  renderWithIcons(<Preview />);
  expect(screen.queryByText('Confirmation')).toBeNull();
  const option = screen.getByTestId('option');
  expect(option.closest('[data-contained]')).not.toBeNull();
  expect(option.closest('[inert]')).toBeNull();
  await userEvent.click(option);
  expect(option).toHaveFocus();
  fireEvent.keyDown(option, { key: 'Escape' });
  expect(screen.queryByTestId('option')).toBeNull();
  expect(close).not.toHaveBeenCalled();
});

it('reports dismissal through the callback on a trigger-owned dialog', async () => {
  const onOpenChange = vi.fn();
  function PageWithTrigger() {
    const [box, setBox] = useState<HTMLDivElement | null>(null);
    return (
      <div ref={setBox}>
        {box && (
          <OverlayPortalProvider container={box} contained>
            <DialogTrigger>
              <Button>Open preferences</Button>
              <Dialog title="Preferences" onOpenChange={onOpenChange}>settings</Dialog>
            </DialogTrigger>
          </OverlayPortalProvider>
        )}
      </div>
    );
  }
  const user = userEvent.setup();
  renderWithIcons(<PageWithTrigger />);
  await user.click(screen.getByRole('button', { name: 'Open preferences' }));
  await user.click(screen.getByRole('button', { name: 'Close dialog' }));
  expect(onOpenChange).toHaveBeenLastCalledWith(false);
  expect(onOpenChange.mock.calls.filter(([open]) => !open)).toHaveLength(1);
});
