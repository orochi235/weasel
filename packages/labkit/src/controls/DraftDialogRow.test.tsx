import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { DraftDialogRow } from './DraftDialogRow';

/** A row whose body hands out its setter, as one that writes after an async step would keep it. */
function row(props: {
  disabled?: boolean;
  setValue: (v: unknown) => void;
  kept: ((v: unknown) => void)[];
}) {
  return (
    <DraftDialogRow
      label="Name"
      summary="name"
      value="old"
      setValue={props.setValue}
      disabled={props.disabled}
    >
      {(value, set) => {
        props.kept.push(set);
        return <span>draft: {String(value)}</span>;
      }}
    </DraftDialogRow>
  );
}

describe('<DraftDialogRow>', () => {
  it("drops a write from a canceled opening's body rather than seeding the next opening's draft", () => {
    const kept: ((v: unknown) => void)[] = [];
    const setValue = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderWithIcons(row({ setValue, kept }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    const stale = kept.at(-1)!;
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    act(() => stale('from the first opening'));
    expect(screen.getByText('draft: old')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('writes nothing at Done once the row is disabled, and takes no edit while it is', () => {
    const kept: ((v: unknown) => void)[] = [];
    const setValue = vi.fn();
    const view = renderWithIcons(row({ setValue, kept }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Name' }));
    act(() => kept.at(-1)!('new'));
    view.rerender(row({ setValue, kept, disabled: true }));
    act(() => kept.at(-1)!('newer'));
    expect(screen.getByText('draft: new')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(setValue).not.toHaveBeenCalled();
  });
});
