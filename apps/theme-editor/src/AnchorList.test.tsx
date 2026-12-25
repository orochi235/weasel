import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { toHexPreview, type Anchor } from '@weasel-js/theme/engine';
import { AnchorList } from './AnchorList';
import { useLabHistory, type LabHistory } from './useLabHistory';

const RED = { name: 'red', hue: 25, lightness: 0.6 };

describe('<AnchorList>', () => {
  afterEach(cleanup);

  it('sets a hue typed into its field', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<AnchorList anchors={[RED]} onChange={onChange} />);
    const hue = screen.getByRole('textbox', { name: /red hue/ });
    await user.clear(hue);
    await user.type(hue, '120{Enter}');
    expect(onChange).toHaveBeenLastCalledWith([{ ...RED, hue: 120 }], 'hue:red');
  });

  it('keeps the lightness it had when its field is cleared', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<AnchorList anchors={[RED]} onChange={onChange} />);
    const lightness = screen.getByRole('textbox', { name: /red lightness/ });
    await user.clear(lightness);
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([
    ['white', { name: 'white', hue: 87.3, lightness: 1 }, '87.3', '1'],
    ['dark', { name: 'dark', hue: 359.6, lightness: 0.2 }, '359.6', '0.2'],
  ])('shows a %s pinned color as it is, and leaves it so when its fields are tabbed through', async (_, anchor, hue, lightness) => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<AnchorList anchors={[anchor]} onChange={onChange} />);
    const field = (part: string) => screen.getByRole('textbox', { name: new RegExp(`${anchor.name} ${part}`) });
    expect(field('hue')).toHaveValue(hue);
    expect(field('lightness')).toHaveValue(lightness);
    await user.click(field('hue'));
    await user.tab();
    await user.tab();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('unpins an anchor', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithIcons(<AnchorList anchors={[RED, { ...RED, name: 'blue' }]} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Unpin red' }));
    expect(onChange).toHaveBeenCalledWith([{ ...RED, name: 'blue' }], 'unpin:red');
  });

  it('keeps a later row mounted when an earlier one is removed', () => {
    const blue = { ...RED, name: 'blue', hue: 250 };
    const { rerender } = renderWithIcons(<AnchorList anchors={[RED, blue]} onChange={vi.fn()} />);
    const field = screen.getByRole('textbox', { name: /blue hue/ });
    rerender(<AnchorList anchors={[blue]} onChange={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: /blue hue/ })).toBe(field);
  });

  it('refuses to recolor a pin onto a color another pin contributes, letting the preview through', () => {
    const blue = { ...RED, name: 'blue', hue: 250 };
    const onChange = vi.fn();
    const onPreview = vi.fn();
    const onCancel = vi.fn();
    renderWithIcons(<AnchorList anchors={[RED, blue]} onChange={onChange} onPreview={onPreview} onCancel={onCancel} />);
    const chip = screen.getByLabelText('Edit blue');
    fireEvent.input(chip, { target: { value: toHexPreview(RED) } });
    expect(onPreview).toHaveBeenCalledTimes(1);
    fireEvent(chip, new Event('change', { bubbles: true }));
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('This color is already pinned');
  });

  it('refuses a hue typed onto another pin\'s color, and allows edits to a list that already repeats one', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const blue = { ...RED, name: 'blue', hue: 250 };
    const { unmount } = renderWithIcons(<AnchorList anchors={[RED, blue]} onChange={onChange} />);
    const hue = screen.getByRole('textbox', { name: /blue hue/ });
    await user.clear(hue);
    await user.type(hue, '25{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('This color is already pinned');
    unmount();
    const twin = { ...RED, name: 'twin' };
    renderWithIcons(<AnchorList anchors={[RED, twin]} onChange={onChange} />);
    const lightness = screen.getByRole('textbox', { name: /twin lightness/ });
    await user.clear(lightness);
    await user.type(lightness, '0.7{Enter}');
    expect(onChange).toHaveBeenLastCalledWith([RED, { ...twin, lightness: 0.7 }], 'lightness:twin');
  });

  it('points at a color picker only where the host offers one', () => {
    const { unmount } = renderWithIcons(<AnchorList anchors={[RED]} onChange={vi.fn()} />);
    expect(screen.getByText('Pinned colors keep their own lightness.')).toBeInTheDocument();
    unmount();
    renderWithIcons(<AnchorList anchors={[]} onChange={vi.fn()} />);
    expect(screen.getByText('Nothing pinned — every color comes from the lightness law.')).toBeInTheDocument();
    cleanup();
    renderWithIcons(<AnchorList anchors={[RED]} onChange={vi.fn()} pickFrom="the panel below" />);
    expect(screen.getByText('Pinned colors keep their own lightness. Pick more from the panel below.')).toBeInTheDocument();
  });
});

describe('<AnchorList> in a host with history', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  let host: LabHistory<readonly Anchor[]>;
  function Host({ initial }: { initial: readonly Anchor[] }) {
    const h = useLabHistory<readonly Anchor[]>(initial);
    host = h;
    return <AnchorList anchors={h.state} onChange={h.update} onPreview={h.preview} onCancel={h.cancelPreview} />;
  }
  const pick = (label: string, hex: string) => fireEvent.input(screen.getByLabelText(label), { target: { value: hex } });
  const close = (label: string) => fireEvent(screen.getByLabelText(label), new Event('change', { bubbles: true }));
  // Exact coordinates no 8-bit hex round-trips, and no chroma: a restore through the hex would change all three.
  const EXACT: Anchor = { name: 'red', hue: 25.123, lightness: 0.5 };

  it('previews a pick held past the coalescing window, and a cancel leaves the anchor and the history untouched', () => {
    vi.useFakeTimers();
    const initial = [EXACT];
    renderWithIcons(<Host initial={initial} />);
    pick('Edit red', '#3366cc');
    expect(host.state[0]).not.toEqual(EXACT);
    act(() => vi.advanceTimersByTime(800));
    pick('Edit red', toHexPreview(EXACT));
    close('Edit red');
    expect(host.state).toBe(initial);
    expect(host.canUndo).toBe(false);
  });

  it('commits a pick as one step that undo takes back to the exact anchor', () => {
    const initial = [EXACT];
    renderWithIcons(<Host initial={initial} />);
    pick('Edit red', '#3366cc');
    pick('Edit red', '#3377dd');
    close('Edit red');
    expect(host.committed[0]).not.toEqual(EXACT);
    act(() => host.undo());
    expect(host.state).toBe(initial);
    expect(host.canUndo).toBe(false);
  });

  it('keeps two quick unpins two undo steps', async () => {
    const blue = { ...RED, name: 'blue', hue: 250 };
    const green = { ...RED, name: 'green', hue: 140 };
    renderWithIcons(<Host initial={[RED, blue, green]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Unpin red' }));
    await userEvent.click(screen.getByRole('button', { name: 'Unpin blue' }));
    expect(host.state.map((a) => a.name)).toEqual(['green']);
    act(() => host.undo());
    expect(host.state.map((a) => a.name)).toEqual(['blue', 'green']);
  });

  it('drops a preview when the history moves under it', () => {
    renderWithIcons(<Host initial={[EXACT, { ...RED, name: 'blue', hue: 250 }]} />);
    fireEvent.click(screen.getByRole('button', { name: 'Unpin blue' }));
    pick('Edit red', '#3366cc');
    act(() => host.undo());
    expect(host.state).toEqual([EXACT, { ...RED, name: 'blue', hue: 250 }]);
  });
});
