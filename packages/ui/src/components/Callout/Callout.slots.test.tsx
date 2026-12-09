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
});
