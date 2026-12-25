import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TokenField } from './TokenField';
import { renderWithIcons } from '../../testing/withIcons';

const chip = (name: string) => screen.getByRole('button', { name });
const editorText = () => screen.getByRole('dialog').querySelector('input')!;

describe('TokenField editor', () => {
  it('shows a value the host gives the open token, and edits from it', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['red']));
    fireEvent.click(chip('red'));
    rerender(at(['blue']));
    expect(editorText().value).toBe('blue');
    fireEvent.change(editorText(), { target: { value: 'blues' } });
    expect(onChange).toHaveBeenLastCalledWith(['blues']);
  });

  it('makes an emptied token empty when create accepts empty text', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} />);
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(['a', '']);
  });

  it('keeps the token when create refuses the emptied text', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a', 'b']} onChange={onChange} create={(t) => (t === '' ? undefined : t)} />);
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: ' ' } });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows its token when the host changes the list around it, and writes to that token', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['a', 'b', 'c']));
    fireEvent.click(chip('b'));
    rerender(at(['b', 'c']));
    expect(screen.getByRole('dialog', { name: 'Edit b' })).toBeTruthy();
    fireEvent.change(editorText(), { target: { value: 'bee' } });
    expect(onChange).toHaveBeenLastCalledWith(['bee', 'c']);
  });

  it('stays open when the host remakes every record alike, and closes when its token is gone', () => {
    type Rec = { id: number; name: string };
    const records = (): Rec[] => [{ id: 1, name: 'one' }, { id: 2, name: 'two' }];
    const at = (value: Rec[]) => (
      <TokenField<Rec> aria-label="Tag" value={value} onChange={() => {}} label={(r) => r.name} create={(t) => ({ id: 0, name: t })} />
    );
    const { rerender } = renderWithIcons(at(records()));
    fireEvent.click(chip('one'));
    rerender(at(records()));
    expect(screen.getByRole('dialog', { name: 'Edit one' })).toBeTruthy();
    rerender(at([{ id: 1, name: 'one, saved' }, { id: 2, name: 'two' }]));
    expect(screen.getByRole('dialog', { name: 'Edit one, saved' })).toBeTruthy();
    rerender(at([{ id: 2, name: 'two' }]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes when the host rewrites the open token and another at once, since nothing says which is which', () => {
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={() => {}} />;
    const { rerender } = renderWithIcons(at(['a', 'b', 'c']));
    fireEvent.click(chip('b'));
    rerender(at(['x', 'y', 'c']));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('writes a late editor update into the list as it is now, and nothing once the field is held', () => {
    const onChange = vi.fn();
    let later: ((next: string) => void) | undefined;
    const at = (value: string[], readOnly = false) => (
      <TokenField
        aria-label="Tag"
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        renderEditor={(_, set) => { later = set; return null; }}
      />
    );
    const { rerender } = renderWithIcons(at(['a', 'b']));
    fireEvent.click(chip('a'));
    const set = later!;
    rerender(at(['a', 'B']));
    act(() => set('A'));
    expect(onChange).toHaveBeenLastCalledWith(['A', 'B']);
    onChange.mockClear();
    rerender(at(['a', 'B'], true));
    act(() => set('A2'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stays open while its own edits change the list', () => {
    const onChange = vi.fn();
    const at = (value: string[]) => <TokenField aria-label="Tag" value={value} onChange={onChange} />;
    const { rerender } = renderWithIcons(at(['a', 'b', 'c']));
    fireEvent.click(chip('b'));
    fireEvent.change(editorText(), { target: { value: 'bee' } });
    rerender(at(['a', 'bee', 'c']));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(editorText().value).toBe('bee');
  });

  it('keeps its anchor, the chip\'s slot, in the document when the chip loses its remove button', () => {
    const at = (minItems: number) => <TokenField aria-label="Tag" value={['a', 'b']} onChange={() => {}} minItems={minItems} />;
    const { rerender } = renderWithIcons(at(1));
    const slot = chip('a').closest('[data-token]')!;
    fireEvent.click(chip('a'));
    rerender(at(2));
    expect(screen.queryByRole('button', { name: 'Remove a' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Edit a' })).toBeTruthy();
    expect(slot.isConnected).toBe(true);
    expect(screen.getByText('a').closest('[data-token]')).toBe(slot);
  });

  it('commits an input method\'s text once, when it is composed, and nothing for a canceled composition', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenField aria-label="Tag" value={['a']} onChange={onChange} />);
    fireEvent.click(chip('a'));
    const text = editorText();
    fireEvent.compositionStart(text);
    fireEvent.change(text, { target: { value: 'aに' } });
    fireEvent.change(text, { target: { value: 'aにほ' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.compositionEnd(text);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(['aにほ']);
    onChange.mockClear();
    fireEvent.compositionStart(text);
    fireEvent.change(text, { target: { value: 'aにほか' } });
    fireEvent.change(text, { target: { value: 'aにほ' } });
    fireEvent.compositionEnd(text);
    expect(onChange).not.toHaveBeenCalled();
  });
});
