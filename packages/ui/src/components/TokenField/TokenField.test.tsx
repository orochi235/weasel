import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { TokenField } from './TokenField';
import { renderWithIcons } from '../../testing/withIcons';

function Controlled({ initial, onChange, reorder, maxItems }: { initial: string[]; onChange?: (v: string[]) => void; reorder?: boolean; maxItems?: number }) {
  const [value, setValue] = useState(initial);
  return (
    <TokenField
      aria-label="Tag"
      reorder={reorder}
      maxItems={maxItems}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const field = () => screen.getByRole('textbox', { name: 'Add to Tag' });
const chip = (name: string) => screen.getByRole('button', { name });

describe('TokenField', () => {
  it('adds a token on Enter and on a comma, trimmed, and clears the field', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: ' red ' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    fireEvent.change(field(), { target: { value: 'blue' } });
    fireEvent.change(field(), { target: { value: 'blue,' } });
    expect(onChange).toHaveBeenLastCalledWith(['red', 'blue']);
    expect((field() as HTMLInputElement).value).toBe('');
  });

  it('makes nothing of a comma typed into an empty field', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: ',' } });
    expect(onChange).not.toHaveBeenCalled();
    expect((field() as HTMLInputElement).value).toBe('');
  });

  it('splits where a comma is typed, and keeps what follows it with the caret at its start', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    await user.type(field(), 'redblue');
    (field() as HTMLInputElement).setSelectionRange(3, 3);
    await user.keyboard(',');
    expect(onChange).toHaveBeenLastCalledWith(['red']);
    expect(field()).toHaveValue('blue');
    expect((field() as HTMLInputElement).selectionStart).toBe(0);
  });

  it('replaces a selection with a typed comma', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    await user.type(field(), 'red-blue');
    (field() as HTMLInputElement).setSelectionRange(3, 4);
    await user.keyboard(',');
    expect(onChange).toHaveBeenLastCalledWith(['red']);
    expect(field()).toHaveValue('blue');
  });

  it('leaves a comma pressed with Meta or Control to the app', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: 'red' } });
    for (const mod of [{ metaKey: true }, { ctrlKey: true }]) expect(fireEvent.keyDown(field(), { key: ',', ...mod })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('red');
  });

  it('leaves an input method\'s Enter to it', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: 'にほ' } });
    for (const init of [{ key: 'Enter', isComposing: true }, { key: 'Enter', keyCode: 229 }]) fireEvent.keyDown(field(), init);
    expect(onChange).not.toHaveBeenCalled();
    expect((field() as HTMLInputElement).value).toBe('にほ');
  });

  it('waits for an input method to settle its text before a blur commits it', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    act(() => field().focus());
    fireEvent.compositionStart(field());
    fireEvent.change(field(), { target: { value: 'にほ,' } });
    fireEvent.blur(field());
    expect(onChange).not.toHaveBeenCalled();
    (field() as HTMLInputElement).value = 'にほん,ご';
    fireEvent.compositionEnd(field());
    expect(onChange).toHaveBeenLastCalledWith(['にほん', 'ご']);
    expect(field()).toHaveValue('');
  });

  it('splits an input method\'s text at its commas only once it is committed', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.compositionStart(field());
    fireEvent.change(field(), { target: { value: 'a,b' } });
    expect(onChange).not.toHaveBeenCalled();
    expect((field() as HTMLInputElement).value).toBe('a,b');
    fireEvent.change(field(), { target: { value: 'ab' } });
    fireEvent.compositionEnd(field());
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.compositionStart(field());
    fireEvent.change(field(), { target: { value: 'ab,c' } });
    fireEvent.compositionEnd(field());
    expect(onChange).toHaveBeenLastCalledWith(['ab']);
    expect((field() as HTMLInputElement).value).toBe('c');
  });

  it('keeps its placeholder once it holds tokens', () => {
    renderWithIcons(<TokenField aria-label="Tag" placeholder="Add tag…" value={['red']} onChange={() => {}} />);
    expect(field()).toHaveAttribute('placeholder', 'Add tag…');
  });

  it('adds what is typed when the field loses focus', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a']} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: 'b' } });
    fireEvent.blur(field());
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);
  });

  it('keeps text that create refuses', () => {
    const onChange = vi.fn();
    renderWithIcons(
      <TokenField<number> aria-label="Tag" value={[]} onChange={onChange} label={String}
        create={(t) => (Number.isFinite(Number(t)) ? Number(t) : undefined)} />,
    );
    fireEvent.change(field(), { target: { value: 'x' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onChange).not.toHaveBeenCalled();
    expect((field() as HTMLInputElement).value).toBe('x');
  });

  it('removes a token by its remove button', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b']} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });

  it('moves from the empty field to the last chip on Backspace, and removes it on a second', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b']} onChange={onChange} />);
    fireEvent.keyDown(field(), { key: 'Backspace' });
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(chip('b'));
    fireEvent.keyDown(chip('b'), { key: 'Backspace' });
    expect(onChange).toHaveBeenLastCalledWith(['a']);
    expect(document.activeElement).toBe(chip('a'));
  });

  it('focuses the chip left after a removal when it has no remove button', () => {
    function AtMin() {
      const [value, setValue] = useState(['a', 'b']);
      return <TokenField aria-label="Tag" minItems={1} value={value} onChange={setValue} />;
    }
    renderWithIcons(<AtMin />);
    act(() => chip('b').focus());
    fireEvent.keyDown(chip('b'), { key: 'Delete' });
    expect(document.activeElement).toBe(chip('a'));
  });

  it('moves focus between chips at minItems, where they have no remove button', () => {
    renderWithIcons(<TokenField aria-label="Tag" minItems={2} value={['a', 'b']} onChange={() => {}} />);
    act(() => chip('a').focus());
    fireEvent.keyDown(chip('a'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chip('b'));
  });

  it('moves focus between chips and the field with the arrow keys', () => {
    renderWithIcons(<Controlled initial={['a', 'b']} />);
    act(() => chip('a').focus());
    fireEvent.keyDown(chip('a'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chip('b'));
    fireEvent.keyDown(chip('b'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(field());
  });

  it('leaves a Meta- or Control-modified arrow to the browser, on a chip and in the field', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b']} onChange={onChange} reorder />);
    act(() => chip('a').focus());
    for (const mod of [{ metaKey: true }, { ctrlKey: true }, { ctrlKey: true, altKey: true }]) {
      expect(fireEvent.keyDown(chip('a'), { key: 'ArrowRight', ...mod })).toBe(true);
      expect(document.activeElement).toBe(chip('a'));
    }
    act(() => field().focus());
    expect(fireEvent.keyDown(field(), { key: 'ArrowLeft', metaKey: true })).toBe(true);
    expect(document.activeElement).toBe(field());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('mirrors the arrow keys in a right-to-left field', () => {
    const onChange = vi.fn();
    const { container } = renderWithIcons(<Controlled initial={['a', 'b', 'c']} onChange={onChange} reorder />);
    container.setAttribute('dir', 'rtl');
    fireEvent.keyDown(field(), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chip('c'));
    fireEvent.keyDown(chip('c'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(chip('b'));
    fireEvent.keyDown(chip('b'), { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(chip('c'));
    act(() => chip('a').focus());
    fireEvent.keyDown(chip('a'), { key: 'ArrowLeft', altKey: true });
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a', 'c']);
  });

  it('moves a chip with Alt+Arrow when it reorders, and keeps focus on it', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b', 'c']} onChange={onChange} reorder />);
    act(() => chip('a').focus());
    fireEvent.keyDown(chip('a'), { key: 'ArrowRight', altKey: true });
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a', 'c']);
    expect(document.activeElement).toBe(chip('a'));
  });

  it('does not move a chip with Alt+Arrow when it does not reorder', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b']} onChange={onChange} />);
    fireEvent.keyDown(chip('a'), { key: 'ArrowRight', altKey: true });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops nothing when the host changes the tokens during a drag', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" reorder value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['A', 'B', 'C']));
    const group = screen.getByRole('group', { name: 'Tag' });
    group.setPointerCapture = vi.fn();
    group.releasePointerCapture = vi.fn();
    // Each chip 50px wide on one line, wherever it stands now.
    const stub = () => {
      for (const slot of group.querySelectorAll<HTMLElement>('[data-token]')) {
        slot.getBoundingClientRect = () => {
          const i = [...group.querySelectorAll('[data-token]')].indexOf(slot);
          return { x: i * 50, y: 0, left: i * 50, top: 0, right: i * 50 + 50, bottom: 20, width: 50, height: 20 } as DOMRect;
        };
      }
    };
    stub();
    fireEvent.pointerDown(chip('B'), { pointerId: 1, button: 0, clientX: 75, clientY: 10 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 110, clientY: 10 });
    rerender(at(['X', 'A', 'B', 'C']));
    stub();
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 195, clientY: 10 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 195, clientY: 10 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves a dragged chip to where it is dropped', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" reorder value={['A', 'B', 'C']} onChange={onChange} />);
    const group = screen.getByRole('group', { name: 'Tag' });
    group.setPointerCapture = vi.fn();
    group.releasePointerCapture = vi.fn();
    group.querySelectorAll<HTMLElement>('[data-token]').forEach((slot, i) => {
      slot.getBoundingClientRect = () => ({ x: i * 50, y: 0, left: i * 50, top: 0, right: i * 50 + 50, bottom: 20, width: 50, height: 20 } as DOMRect);
    });
    fireEvent.pointerDown(chip('A'), { pointerId: 1, button: 0, clientX: 25, clientY: 10 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 90, clientY: 10 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 145, clientY: 10 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 145, clientY: 10 });
    expect(onChange).toHaveBeenLastCalledWith(['B', 'C', 'A']);
  });

  it('edits a token in its popover', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a', 'b']} onChange={onChange} />);
    fireEvent.click(chip('b'));
    const dialog = screen.getByRole('dialog', { name: 'Edit b' });
    fireEvent.change(dialog.querySelector('input')!, { target: { value: 'bee' } });
    expect(onChange).toHaveBeenLastCalledWith(['a', 'bee']);
  });

  it('draws a caller editor, and names a token with a problem by it', () => {
    type Opt = { value: string; label: string };
    const onChange = vi.fn();
    renderWithIcons(
      <TokenField<Opt>
        aria-label="Option"
        value={[{ value: 'a', label: 'Apple' }, { value: 'a', label: 'Avocado' }]}
        onChange={onChange}
        label={(o) => o.label}
        create={(t) => ({ value: t, label: t })}
        problem={(all, i) => (all.findIndex((o) => o.value === all[i]!.value) < i ? 'Repeats an earlier value' : undefined)}
        renderEditor={(o, set) => <input aria-label="Value" value={o.value} onChange={(e) => set({ ...o, value: e.target.value })} />}
      />,
    );
    expect(chip('Avocado, Repeats an earlier value')).toBeTruthy();
    fireEvent.click(chip('Avocado, Repeats an earlier value'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Value' }), { target: { value: 'v' } });
    expect(onChange).toHaveBeenLastCalledWith([{ value: 'a', label: 'Apple' }, { value: 'v', label: 'Avocado' }]);
  });

  it('closes an open editor once the field is held or the token locked, and keeps it closed', () => {
    const onChange = vi.fn();
    const at = (props: { readOnly?: boolean; disabled?: boolean; locked?: (i: number) => boolean }) => (
      <TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} {...props} />
    );
    for (const held of [{ readOnly: true }, { disabled: true }, { locked: () => true }]) {
      const { rerender, unmount } = renderWithIcons(at({}));
      fireEvent.click(chip('b'));
      expect(screen.getByRole('dialog', { name: 'Edit b' })).toBeTruthy();
      rerender(at(held));
      expect(screen.queryByRole('dialog')).toBeNull();
      rerender(at({}));
      expect(screen.queryByRole('dialog')).toBeNull();
      unmount();
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forgets the editor of a token the host removes, so a later token does not open it', () => {
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={() => {}} />;
    const { rerender } = renderWithIcons(at(['a', 'b']));
    fireEvent.click(chip('b'));
    rerender(at(['a']));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(at(['a', 'c']));
    // A second render, as any later one would, reads the new chip's ref as the editor's anchor.
    rerender(at(['a', 'c']));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stops removing at minItems and adding at maxItems', () => {
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={() => {}} minItems={2} maxItems={2} />);
    expect(screen.queryByRole('button', { name: 'Remove a' })).toBeNull();
    expect((field() as HTMLInputElement).disabled).toBe(true);
  });

  it('leaves the forward arrow alone on the last chip of a full field, keeping focus there', () => {
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={() => {}} maxItems={2} />);
    act(() => chip('b').focus());
    expect(fireEvent.keyDown(chip('b'), { key: 'ArrowRight' })).toBe(true);
    expect(document.activeElement).toBe(chip('b'));
  });

  it('moves a chip with Alt+Arrow at minItems, where it has no remove button', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" reorder minItems={2} value={['a', 'b']} onChange={onChange} />);
    fireEvent.keyDown(chip('a'), { key: 'ArrowRight', altKey: true });
    expect(onChange).toHaveBeenLastCalledWith(['b', 'a']);
  });

  it('opens no editor on a locked token, which can still be removed', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} locked={(i) => i === 0} />);
    fireEvent.click(screen.getByRole('group', { name: 'a' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Remove a' }));
    expect(onChange).toHaveBeenLastCalledWith(['b']);
  });

  it('takes no input when disabled', () => {
    renderWithIcons(<TokenField aria-label="Tag" value={['a']} onChange={() => {}} disabled />);
    expect((field() as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Remove a' })).toBeNull();
  });
  it('keeps a field held for a reason reachable, and tells the reason', () => {
    const onChange = vi.fn();
    for (const held of [{ readOnly: true, readOnlyReason: 'Managed by your workspace' }, { disabled: true, disabledReason: 'Managed by your workspace' }]) {
      const { unmount } = renderWithIcons(<TokenField aria-label="Tag" value={['a']} onChange={onChange} {...held} />);
      const input = field() as HTMLInputElement;
      expect(input.disabled).toBe(false);
      expect(input.readOnly).toBe(true);
      expect(input).toHaveAccessibleDescription('Managed by your workspace');
      act(() => input.focus());
      expect(document.activeElement).toBe(input);
      fireEvent.change(input, { target: { value: 'b,' } });
      fireEvent.blur(input);
      unmount();
    }
    expect(onChange).not.toHaveBeenCalled();
  });

  it('leaves Enter to the form once the field is held with text in it', () => {
    const at = (readOnly: boolean) => <TokenField aria-label="Tag" value={[]} onChange={() => {}} readOnly={readOnly} />;
    const { rerender } = renderWithIcons(at(false));
    fireEvent.change(field(), { target: { value: 'red' } });
    rerender(at(true));
    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(true);
  });

  it('leaves Backspace to the text when the caret is at its start', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={['a']} onChange={onChange} />);
    act(() => field().focus());
    fireEvent.change(field(), { target: { value: 'bc' } });
    (field() as HTMLInputElement).setSelectionRange(0, 0);
    expect(fireEvent.keyDown(field(), { key: 'Backspace' })).toBe(true);
    expect(document.activeElement).toBe(field());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves focus to the new last chip when an add fills the field', () => {
    renderWithIcons(<Controlled initial={['a', 'b']} maxItems={3} />);
    act(() => field().focus());
    fireEvent.change(field(), { target: { value: 'c' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(document.activeElement).toBe(chip('c'));
  });

  it('ends a token at each comma in pasted text', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} />);
    fireEvent.change(field(), { target: { value: 'red, green,, blue' } });
    expect(onChange).toHaveBeenLastCalledWith(['red', 'green']);
    expect((field() as HTMLInputElement).value).toBe(' blue');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(['red', 'green', 'blue']);
  });

  it('keeps the pasted text past maxItems in the field', () => {
    const onChange = vi.fn();
    renderWithIcons(<Controlled initial={[]} onChange={onChange} maxItems={2} />);
    act(() => field().focus());
    fireEvent.change(field(), { target: { value: 'a,b,c,d' } });
    expect(onChange).toHaveBeenLastCalledWith(['a', 'b']);
    expect((field() as HTMLInputElement).value).toBe('c, d');
    expect(document.activeElement).toBe(chip('b'));
  });

  it('splits a paste at its commas before holding each token to maxLength, and keeps one past it in the field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={[]} onChange={onChange} maxLength={4} />);
    await user.click(field());
    await user.paste('blue, green, red,');
    expect(onChange).toHaveBeenLastCalledWith(['blue', 'red']);
    expect(field()).toHaveValue('green, ');
  });

  it('keeps one pasted token past maxLength whole in the field, and makes no token of it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={[]} onChange={onChange} maxLength={4} />);
    await user.click(field());
    await user.paste('purple');
    expect(field()).toHaveValue('purple');
    await user.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(field()).toHaveValue('purple');
  });

  it('holds typing to maxLength in the token being typed, not across the whole field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={[]} onChange={onChange} maxLength={3} />);
    await user.click(field());
    await user.paste('abcd, x');
    expect(field()).toHaveValue('abcd, x');
    await user.keyboard('yz');
    expect(field()).toHaveValue('abcd, xyz');
    await user.keyboard('w');
    expect(field()).toHaveValue('abcd, xyz');
    expect(onChange).not.toHaveBeenCalled();
  });
});
