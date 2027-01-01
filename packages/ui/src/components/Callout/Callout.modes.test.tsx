import { useRef } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OverlayTriggerStateContext } from 'react-aria-components';
import { Pressable } from '../Pressable';
import { Callout, CalloutTrigger } from './Callout';
import { renderWithIcons } from '../../testing/withIcons';

const RECT = { x: 100, y: 100, width: 20, height: 20 };

function enclosingOverlay() {
  return { isOpen: true, setOpen: vi.fn(), open: vi.fn(), close: vi.fn(), toggle: vi.fn(), point: null, setPoint: vi.fn() };
}

describe('Callout with open state of its own', () => {
  it('closes only itself from its close button inside another overlay', () => {
    const outer = enclosingOverlay();
    const onOpenChange = vi.fn();
    renderWithIcons(
      <OverlayTriggerStateContext.Provider value={outer}>
        <Callout open anchorRect={RECT} title="Note" onOpenChange={onOpenChange}>Body</Callout>
      </OverlayTriggerStateContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close callout' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(outer.close).not.toHaveBeenCalled();
  });
});

describe('Callout with only defaultOpen', () => {
  type Anchoring = 'triggerRef' | 'anchorRect';
  function Uncontrolled({ anchoring, modal, onOpenChange, onDismiss }: {
    anchoring: Anchoring; modal?: boolean; onOpenChange: (open: boolean) => void; onDismiss: () => void;
  }) {
    const anchor = useRef<HTMLDivElement>(null);
    return (
      <>
        <div ref={anchor}>anchor</div>
        <button type="button">outside</button>
        <Callout
          defaultOpen
          {...(anchoring === 'anchorRect' ? { anchorRect: RECT } : { triggerRef: anchor })}
          modal={modal}
          showCloseButton
          title="Note"
          onOpenChange={onOpenChange}
          onDismiss={onDismiss}
        >
          Body
        </Callout>
      </>
    );
  }
  const cases: [Anchoring, boolean][] = [['triggerRef', false], ['anchorRect', false], ['triggerRef', true], ['anchorRect', true]];
  const role = (modal: boolean) => (modal ? 'alertdialog' : 'dialog');

  for (const [anchoring, modal] of cases) {
    const name = `${anchoring}${modal ? ', modal' : ''}`;
    const subject = () => {
      const onOpenChange = vi.fn();
      const onDismiss = vi.fn();
      renderWithIcons(<Uncontrolled anchoring={anchoring} modal={modal} onOpenChange={onOpenChange} onDismiss={onDismiss} />);
      expect(screen.getByRole(role(modal))).toBeTruthy();
      return { onOpenChange, onDismiss };
    };

    it(`closes from its close button (${name})`, () => {
      const { onOpenChange, onDismiss } = subject();
      fireEvent.click(screen.getByRole('button', { name: 'Close callout' }));
      expect(screen.queryByRole(role(modal))).toBeNull();
      expect(onOpenChange.mock.calls).toEqual([[false]]);
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it(`closes on Escape (${name})`, () => {
      const { onOpenChange, onDismiss } = subject();
      fireEvent.keyDown(screen.getByRole(role(modal)), { key: 'Escape' });
      expect(screen.queryByRole(role(modal))).toBeNull();
      expect(onOpenChange.mock.calls).toEqual([[false]]);
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it(`${modal ? 'stays up through' : 'closes on'} an outside click (${name})`, async () => {
      const { onOpenChange, onDismiss } = subject();
      await userEvent.setup().click(screen.getByText('outside'));
      if (modal) {
        expect(screen.getByRole('alertdialog')).toBeTruthy();
        expect(onOpenChange).not.toHaveBeenCalled();
      } else {
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(onOpenChange.mock.calls).toEqual([[false]]);
      }
      expect(onDismiss).not.toHaveBeenCalled();
    });
  }

  it('reports one close for an outside click whose blur closes it too', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Uncontrolled anchoring="anchorRect" onOpenChange={onOpenChange} onDismiss={vi.fn()} />);
    act(() => screen.getByRole('dialog').focus());
    await userEvent.setup().click(screen.getByText('outside'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it('closes only itself inside another overlay', () => {
    const outer = enclosingOverlay();
    renderWithIcons(
      <OverlayTriggerStateContext.Provider value={outer}>
        <Callout defaultOpen anchorRect={RECT} title="Note">Body</Callout>
      </OverlayTriggerStateContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close callout' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(outer.close).not.toHaveBeenCalled();
  });
});

describe('Callout pinned open, on an outside press', () => {
  function Pinned({ onOpenChange, refuse }: { onOpenChange: (open: boolean) => void; refuse?: boolean }) {
    return (
      <>
        <button type="button">outside</button>
        <Callout
          open anchorRect={RECT} title="Note" onOpenChange={onOpenChange}
          shouldCloseOnInteractOutside={refuse ? (el) => el.textContent !== 'outside' : undefined}
        >
          <button type="button">inside</button>
        </Callout>
      </>
    );
  }

  it('reports the close once, whether or not focus was inside', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Pinned onOpenChange={onOpenChange} />);
    const user = userEvent.setup();
    await user.click(screen.getByText('outside'));
    expect(onOpenChange.mock.calls).toEqual([[false]]);
    act(() => screen.getByRole('button', { name: 'inside' }).focus());
    await user.click(screen.getByText('outside'));
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it('dismisses on a primary press but leaves right and middle presses alone', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Pinned onOpenChange={onOpenChange} />);
    const user = userEvent.setup();
    const target = screen.getByText('outside');
    await user.pointer([{ keys: '[MouseRight]', target }, { keys: '[MouseMiddle]', target }]);
    expect(onOpenChange).not.toHaveBeenCalled();
    await user.click(target);
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  });

  it('stays quiet for a press inside it', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Pinned onOpenChange={onOpenChange} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'inside' }));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('honors shouldCloseOnInteractOutside', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(<Pinned onOpenChange={onOpenChange} refuse />);
    await userEvent.setup().click(screen.getByText('outside'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('Callout under a CalloutTrigger', () => {
  const composed = (onOpenChange: (open: boolean) => void) => renderWithIcons(
    <CalloutTrigger>
      <Pressable><button type="button">Explain</button></Pressable>
      <Callout title="Heads up" onOpenChange={onOpenChange}>Body</Callout>
    </CalloutTrigger>,
  );

  it('reports opening and an Escape close through onOpenChange', () => {
    const onOpenChange = vi.fn();
    composed(onOpenChange);
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('closes on an outside click after its trigger opened it, with focus left on the trigger', async () => {
    const onOpenChange = vi.fn();
    renderWithIcons(
      <>
        <button type="button">outside</button>
        <CalloutTrigger>
          <Pressable><button type="button">Explain</button></Pressable>
          <Callout title="Heads up" onOpenChange={onOpenChange}>Body</Callout>
        </CalloutTrigger>
      </>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Explain' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    await user.click(screen.getByText('outside'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(screen.getByText('outside')).toHaveFocus();
  });

  it('leaves a press on its trigger to the trigger, which closes it once', async () => {
    const onOpenChange = vi.fn();
    composed(onOpenChange);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Explain' }));
    await user.click(screen.getByRole('button', { name: 'Explain' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('reports no close made while it held its own open state, on rejoining the trigger', () => {
    const onOpenChange = vi.fn();
    const Rejoin = ({ own, triggerOpen }: { own?: boolean; triggerOpen: boolean }) => (
      <CalloutTrigger isOpen={triggerOpen}>
        <Pressable><button type="button">Explain</button></Pressable>
        <Callout title="Heads up" onOpenChange={onOpenChange} {...(own === undefined ? {} : { open: own })}>Body</Callout>
      </CalloutTrigger>
    );
    const { rerender } = renderWithIcons(<Rejoin triggerOpen />);
    rerender(<Rejoin own triggerOpen />);
    rerender(<Rejoin own triggerOpen={false} />);
    rerender(<Rejoin triggerOpen={false} />);
    expect(onOpenChange).not.toHaveBeenCalled();
    rerender(<Rejoin triggerOpen />);
    expect(onOpenChange.mock.calls).toEqual([[true]]);
  });

  it('reports a close-button close through onOpenChange once', () => {
    const onOpenChange = vi.fn();
    composed(onOpenChange);
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close callout' }));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
