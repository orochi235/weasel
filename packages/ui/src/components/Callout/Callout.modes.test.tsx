import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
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

  it('reports a close-button close through onOpenChange once', () => {
    const onOpenChange = vi.fn();
    composed(onOpenChange);
    fireEvent.click(screen.getByRole('button', { name: 'Explain' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close callout' }));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
});
