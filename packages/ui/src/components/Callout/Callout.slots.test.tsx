import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { Callout } from './Callout';
import { renderWithIcons } from '../../testing/withIcons';

const RECT = { x: 100, y: 100, width: 20, height: 20 };

describe('Callout slots', () => {
  it('draws no header, heading or footer for a title or footer that renders nothing', () => {
    renderWithIcons(
      <Callout open anchorRect={RECT} showCloseButton={false} title={false} footer={null}>
        Body
      </Callout>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.querySelector('header')).toBeNull();
    expect(dialog.querySelector('footer')).toBeNull();
    expect(dialog).not.toHaveAttribute('aria-labelledby');
  });

  it('names a modal callout\'s popover as its alertdialog: the consumer\'s label first, then the title', () => {
    const { unmount } = renderWithIcons(
      <Callout open anchorRect={RECT} modal title="Delete?" aria-label="Confirm deletion">Body</Callout>,
    );
    const named = screen.getByRole('alertdialog');
    expect(named).toHaveAccessibleName('Confirm deletion');
    const popover = named.closest('[data-weasel-overlay]')!;
    expect(popover).toHaveAttribute('aria-label', 'Confirm deletion');
    expect(popover).not.toHaveAttribute('aria-labelledby');
    unmount();
    renderWithIcons(<Callout open anchorRect={RECT} modal title="Delete?">Body</Callout>);
    const titled = screen.getByRole('alertdialog');
    expect(titled).toHaveAccessibleName('Delete?');
    expect(titled.closest('[data-weasel-overlay]')).toHaveAttribute('aria-labelledby', titled.getAttribute('aria-labelledby'));
  });
});
