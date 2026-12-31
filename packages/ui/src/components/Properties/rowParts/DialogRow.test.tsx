import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Button } from '../../Button';
import { DialogRow } from './DialogRow';
import { renderWithIcons } from '../../../testing/withIcons';

describe('DialogRow', () => {
  it('shows the summary on a button and keeps the body unmounted while closed', () => {
    let mounted = 0;
    function Body() {
      mounted++;
      return <p>body</p>;
    }
    renderWithIcons(
      <DialogRow label="Globs" summary="a, b">
        {() => <Body />}
      </DialogRow>,
    );
    expect(screen.getByRole('button', { name: 'Edit Globs' })).toHaveAccessibleDescription('a, b');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mounted).toBe(0);
  });

  it('opens the body in a dialog titled by the label, and Done closes it', () => {
    renderWithIcons(
      <DialogRow label="Globs" summary="a">
        {() => <p>body</p>}
      </DialogRow>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Globs' })).toBeTruthy();
    expect(screen.getByText('body')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hands a function body close, and lets it use hooks', () => {
    function Body({ close }: { close: () => void }) {
      const [n, setN] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setN(n + 1)}>
            count {n}
          </button>
          <button type="button" onClick={close}>
            apply
          </button>
        </>
      );
    }
    renderWithIcons(
      <DialogRow label="X" summary="-" footer={null}>
        {(close) => <Body close={close} />}
      </DialogRow>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit X' }));
    fireEvent.click(screen.getByRole('button', { name: 'count 0' }));
    expect(screen.getByRole('button', { name: 'count 1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'apply' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('names each trigger by its row label, text or not, and describes it by its summary', () => {
    renderWithIcons(
      <>
        <DialogRow label={<strong>Include</strong>} summary="None">{() => null}</DialogRow>
        <DialogRow label={<strong>Exclude</strong>} summary="None">{() => null}</DialogRow>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Edit Include' })).toHaveAccessibleDescription('None');
    expect(screen.getByRole('button', { name: 'Edit Exclude' })).toHaveAccessibleDescription('None');
  });

  it('keeps a trigger disabled for a reason focusable, described by that reason and its summary', () => {
    renderWithIcons(
      <DialogRow label="Globs" summary="a, b" disabled disabledReason="Preset is locked">{() => null}</DialogRow>,
    );
    const trigger = screen.getByRole('button', { name: 'Edit Globs' });
    expect(trigger).not.toBeDisabled();
    expect(trigger).toHaveAttribute('aria-disabled', 'true');
    expect(trigger).toHaveAccessibleDescription(expect.stringContaining('a, b'));
    expect(trigger).toHaveAccessibleDescription(expect.stringContaining('Preset is locked'));
    fireEvent.click(trigger);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('disables a trigger held with no reason outright', () => {
    renderWithIcons(<DialogRow label="Globs" summary="a" disabled>{() => null}</DialogRow>);
    expect(screen.getByRole('button', { name: 'Edit Globs' })).toBeDisabled();
  });

  it('disables the controls in an open dialog once its row is disabled', () => {
    const body = () => <Button>apply</Button>;
    const { rerender } = renderWithIcons(
      <DialogRow label="Globs" summary="a">
        {body}
      </DialogRow>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit Globs' }));
    expect(screen.getByRole('button', { name: 'apply' })).not.toBeDisabled();
    rerender(
      <DialogRow label="Globs" summary="a" disabled>
        {body}
      </DialogRow>,
    );
    expect(screen.getByRole('button', { name: 'apply' })).toBeDisabled();
  });
});
