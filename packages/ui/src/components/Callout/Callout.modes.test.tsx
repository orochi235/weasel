import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { OverlayTriggerStateContext } from 'react-aria-components';
import { Callout } from './Callout';
import { renderWithIcons } from '../../testing/withIcons';

const RECT = { x: 100, y: 100, width: 20, height: 20 };

function enclosingOverlay() {
  return { isOpen: true, setOpen: vi.fn(), open: vi.fn(), close: vi.fn(), toggle: vi.fn() };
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
