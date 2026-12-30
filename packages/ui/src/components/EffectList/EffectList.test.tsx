import { expectTypeOf } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { cssColorLiteral } from '@weasel-js/paint';
import { renderWithIcons } from '../../testing/withIcons';
import { EffectList, type EffectKind, type EffectListEdited, type EffectListItem, type EffectListProps } from './EffectList';

const KINDS: Record<string, EffectKind> = {
  match: { label: 'Match', color: cssColorLiteral('#7fd0ff') },
  weld: { label: 'Weld', color: 2 },
};

const START: EffectListItem[] = [
  { id: 'a', kind: 'match', name: 'A', on: true },
  { id: 'b', kind: 'weld', name: 'B', on: true },
  { id: 'c', kind: 'match', name: 'C', on: false },
];

type HeldProps = Partial<EffectListProps<EffectListItem>> & { onItems?: (v: EffectListItem[]) => void };

function Held({ onItems, onSelectionChange, ...rest }: HeldProps) {
  const [items, setItems] = useState(START);
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <EffectList
      aria-label="Stages"
      kinds={KINDS}
      items={items}
      selected={selected}
      onSelectionChange={(id) => {
        setSelected(id);
        onSelectionChange?.(id);
      }}
      renderBody={(item) => <p>Settings of {item.name}</p>}
      {...rest}
      onChange={(next) => {
        setItems(next);
        onItems?.(next);
      }}
    />
  );
}

const ids = (v: EffectListItem[]): string[] => v.map((it) => it.id);
const handle = (name: string): HTMLElement => screen.getByRole('button', { name: `Drag to reorder ${name}` });

const ROW_H = 40;

/** Cards are zero-height in jsdom; stamp 40px rows so a drag has somewhere to land. */
function stubRows(): void {
  const list = screen.getByRole('group', { name: 'Stages' });
  Array.from(list.children).forEach((row, i) => {
    Object.defineProperty(row, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ x: 0, y: i * ROW_H, top: i * ROW_H, left: 0, right: 300, bottom: (i + 1) * ROW_H, width: 300, height: ROW_H }) as DOMRect,
    });
  });
  list.setPointerCapture = vi.fn();
  list.releasePointerCapture = vi.fn();
}

describe('EffectList', () => {
  it('leaves keyboard events from portalled settings to the editor', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held
      selected="a"
      onItems={onItems}
      renderBody={() => createPortal(<button type="button">Editor</button>, document.body)}
    />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Editor' }), { key: 'ArrowDown', altKey: true });
    expect(onItems).not.toHaveBeenCalled();
    fireEvent.keyDown(handle('A'), { key: 'ArrowDown', altKey: true });
    expect(ids(onItems.mock.lastCall![0])).toEqual(['b', 'a', 'c']);
  });

  it('returns focus to the card handle when its focused settings close', () => {
    const renderBody = () => <input aria-label="Strength" />;
    const { rerender } = renderWithIcons(<Held selected="a" renderBody={renderBody} />);
    act(() => screen.getByRole('textbox', { name: 'Strength' }).focus());
    rerender(<Held selected={null} renderBody={renderBody} />);
    expect(handle('A')).toHaveFocus();
  });

  it('moves a card dragged by its number', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    stubRows();
    fireEvent.pointerDown(handle('A'), { pointerId: 1, button: 0, clientX: 10, clientY: 20 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 10, clientY: 110 });
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 10, clientY: 110 });
    expect(ids(onItems.mock.lastCall![0])).toEqual(['b', 'c', 'a']);
  });

  it('reports no move when the dragged card is removed before the drop', () => {
    const onChange = vi.fn();
    function Dropping() {
      const [items, setItems] = useState(START);
      return (
        <>
          <EffectList aria-label="Stages" kinds={KINDS} items={items} onChange={onChange} />
          <button type="button" onClick={() => setItems((v) => v.filter((it) => it.id !== 'b'))}>Drop B</button>
        </>
      );
    }
    renderWithIcons(<Dropping />);
    stubRows();
    fireEvent.pointerDown(handle('B'), { pointerId: 1, button: 0, clientX: 10, clientY: 60 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 10, clientY: 110 });
    act(() => screen.getByRole('button', { name: 'Drop B' }).click());
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 10, clientY: 110 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens a card on a press of its number that does not drag, and closes it on a second', () => {
    const onSelectionChange = vi.fn();
    renderWithIcons(<Held onSelectionChange={onSelectionChange} />);
    stubRows();
    const press = () => {
      fireEvent.pointerDown(handle('B'), { pointerId: 1, button: 0, clientX: 10, clientY: 60 });
      fireEvent.pointerUp(document, { pointerId: 1, clientX: 10, clientY: 60 });
    };
    press();
    expect(onSelectionChange).toHaveBeenLastCalledWith('b');
    expect(handle('B')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Settings of B')).toBeInTheDocument();
    expect(screen.queryByText('Settings of A')).toBeNull();
    press();
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByText('Settings of B')).toBeNull();
  });

  it('opens a card from the keyboard on its number', () => {
    renderWithIcons(<Held />);
    fireEvent.click(handle('C'));
    expect(screen.getByText('Settings of C')).toBeInTheDocument();
  });

  it('moves a card with Alt+Up and Alt+Down, focus staying where it was', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    const grip = handle('A');
    grip.focus();
    fireEvent.keyDown(grip, { key: 'ArrowDown', altKey: true });
    expect(ids(onItems.mock.lastCall![0])).toEqual(['b', 'a', 'c']);
    expect(handle('A')).toHaveFocus();
    const field = screen.getByRole('textbox', { name: 'Name of card 2' });
    field.focus();
    fireEvent.keyDown(field, { key: 'ArrowUp', altKey: true });
    expect(ids(onItems.mock.lastCall![0])).toEqual(['a', 'b', 'c']);
    expect(field).toHaveFocus();
  });

  it("leaves an input method's Alt+arrows to it", () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    const field = screen.getByRole('textbox', { name: 'Name of card 1' });
    for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
      expect(fireEvent.keyDown(field, { key: 'ArrowDown', altKey: true, ...init })).toBe(true);
    }
    expect(onItems).not.toHaveBeenCalled();
  });

  it('leaves focus where it went after a keyboard move the owner did not make', () => {
    const list = (label: string) => (
      <>
        <EffectList aria-label={label} kinds={KINDS} items={START} onChange={() => {}} />
        <button type="button">Elsewhere</button>
      </>
    );
    const { rerender } = renderWithIcons(list('Stages'));
    const field = screen.getByRole('textbox', { name: 'Name of card 1' });
    act(() => field.focus());
    fireEvent.keyDown(field, { key: 'ArrowDown', altKey: true });
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' });
    act(() => elsewhere.focus());
    rerender(list('Steps'));
    expect(elsewhere).toHaveFocus();
  });

  it('does nothing past either end', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    fireEvent.keyDown(handle('A'), { key: 'ArrowUp', altKey: true });
    fireEvent.keyDown(handle('C'), { key: 'ArrowDown', altKey: true });
    expect(onItems).not.toHaveBeenCalled();
  });

  it('switches a card on and off', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Run C' }));
    expect(onItems.mock.lastCall![0][2]).toMatchObject({ id: 'c', on: true });
    fireEvent.click(screen.getByRole('switch', { name: 'Run A' }));
    expect(onItems.mock.lastCall![0][0]).toMatchObject({ id: 'a', on: false });
  });

  it('runs one card alone on an Alt-click of its switch, and every card on a second', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    const on = () => onItems.mock.lastCall![0].map((it: EffectListItem) => it.on);
    fireEvent.click(screen.getByRole('switch', { name: 'Run C' }), { altKey: true });
    expect(on()).toEqual([false, false, true]);
    fireEvent.click(screen.getByRole('switch', { name: 'Run C' }), { altKey: true });
    expect(on()).toEqual([true, true, true]);
    fireEvent.click(screen.getByRole('switch', { name: 'Run A' }));
    expect(on()).toEqual([false, true, true]);
  });

  it('runs a card alone on an Alt-press whose click reaches the switch without Alt', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    const run = screen.getByRole('switch', { name: 'Run C' });
    // A press on the track: the label forwards its click to the input, and a browser may drop the modifiers.
    fireEvent.pointerDown(run, { altKey: true });
    fireEvent.click(run);
    expect(onItems.mock.lastCall![0].map((it: EffectListItem) => it.on)).toEqual([false, false, true]);
  });

  it('toggles only its own switch after an Alt-click on the card number', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    fireEvent.click(handle('C'), { altKey: true });
    fireEvent.click(screen.getByRole('switch', { name: 'Run C' }));
    expect(onItems.mock.lastCall![0].map((it: EffectListItem) => it.on)).toEqual([true, true, true]);
  });

  it('forgets Alt when a switch press is canceled', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    const run = screen.getByRole('switch', { name: 'Run C' });
    fireEvent.pointerDown(run, { altKey: true });
    fireEvent.pointerCancel(run);
    fireEvent.click(run);
    expect(onItems.mock.lastCall![0].map((it: EffectListItem) => it.on)).toEqual([true, true, true]);
  });

  it('renames a card', () => {
    const onItems = vi.fn();
    renderWithIcons(<Held onItems={onItems} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Name of card 2' }), { target: { value: 'Bridge' } });
    expect(onItems.mock.lastCall![0][1]).toMatchObject({ id: 'b', name: 'Bridge' });
  });

  it('inserts the copy onDuplicate makes after its card, and has no duplicate button without it', () => {
    const onItems = vi.fn();
    const { unmount } = renderWithIcons(<Held onItems={onItems} onDuplicate={(it) => ({ ...it, id: `${it.id}2`, name: `${it.name} copy` })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate A' }));
    expect(ids(onItems.mock.lastCall![0])).toEqual(['a', 'a2', 'b', 'c']);
    expect(screen.getByRole('textbox', { name: 'Name of card 2' })).toHaveValue('A copy');
    unmount();
    renderWithIcons(<Held />);
    expect(screen.queryByRole('button', { name: /^Duplicate/ })).toBeNull();
  });

  it('removes a card, closing it when it was open', () => {
    const onItems = vi.fn();
    const onSelectionChange = vi.fn();
    renderWithIcons(<Held onItems={onItems} onSelectionChange={onSelectionChange} />);
    fireEvent.click(handle('B'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove B' }));
    expect(ids(onItems.mock.lastCall![0])).toEqual(['a', 'c']);
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  });

  it('hands focus to the next card\'s remove button when a card is removed, else the previous one\'s', () => {
    renderWithIcons(<Held />);
    act(() => screen.getByRole('button', { name: 'Remove B' }).focus());
    fireEvent.click(screen.getByRole('button', { name: 'Remove B' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove C' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove C' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove A' }));
  });

  it('hands focus to the next card\'s number when a focused card goes and cards have no remove button', () => {
    function Dropping() {
      const [items, setItems] = useState(START);
      return (
        <>
          <EffectList aria-label="Stages" kinds={KINDS} items={items} onChange={setItems} removable={false} />
          <button type="button" onClick={() => setItems((v) => v.filter((it) => it.id !== 'b'))}>Drop B</button>
        </>
      );
    }
    renderWithIcons(<Dropping />);
    const field = screen.getByRole('textbox', { name: 'Name of card 2' });
    act(() => field.focus());
    // A keystroke, not a click, so focus stays in the card as it goes.
    act(() => screen.getByRole('button', { name: 'Drop B' }).click());
    expect(document.activeElement).toBe(handle('C'));
  });

  it('hands focus to the next card\'s own number, not a remove button in a list in its body', () => {
    function Dropping() {
      const [items, setItems] = useState(START);
      return (
        <>
          <EffectList
            aria-label="Stages"
            kinds={KINDS}
            items={items}
            onChange={setItems}
            removable={false}
            selected="c"
            renderBody={() => <EffectList aria-label="Inner" kinds={KINDS} items={START} onChange={() => {}} />}
          />
          <button type="button" onClick={() => setItems((v) => v.filter((it) => it.id !== 'b'))}>Drop B</button>
        </>
      );
    }
    renderWithIcons(<Dropping />);
    const outer = screen.getByRole('group', { name: 'Stages' });
    act(() => within(outer).getAllByRole('textbox', { name: 'Name of card 2' })[0]!.focus());
    act(() => screen.getByRole('button', { name: 'Drop B' }).click());
    expect(document.activeElement).toBe(within(outer).getAllByRole('button', { name: 'Drag to reorder C' })[0]);
  });

  it('moves only the inner card when one list sits in another\'s open card', () => {
    const outer = vi.fn();
    const inner = vi.fn();
    function Nested() {
      const [items, setItems] = useState(START);
      return (
        <Held
          onItems={outer}
          renderBody={() => (
            <EffectList aria-label="Inner" kinds={KINDS} items={items} onChange={(next) => { setItems(next); inner(next); }} />
          )}
        />
      );
    }
    renderWithIcons(<Nested />);
    fireEvent.click(handle('B'));
    const innerGrip = within(screen.getByRole('group', { name: 'Inner' })).getByRole('button', { name: 'Drag to reorder A' });
    fireEvent.keyDown(innerGrip, { key: 'ArrowDown', altKey: true });
    expect(ids(inner.mock.lastCall![0])).toEqual(['b', 'a', 'c']);
    expect(outer).not.toHaveBeenCalled();
  });

  it('moves no outer card on a reorder key in a read-only list in its open card', () => {
    const outer = vi.fn();
    renderWithIcons(
      <Held
        onItems={outer}
        renderBody={() => <EffectList aria-label="Inner" kinds={KINDS} items={START} onChange={() => {}} readOnly />}
      />,
    );
    fireEvent.click(handle('B'));
    const inner = screen.getByRole('group', { name: 'Inner' });
    fireEvent.keyDown(within(inner).getByRole('textbox', { name: 'Name of card 1' }), { key: 'ArrowDown', altKey: true });
    expect(outer).not.toHaveBeenCalled();
  });

  it('has no remove buttons when not removable', () => {
    renderWithIcons(<Held removable={false} />);
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  });

  it('draws each kind by its label, and an unknown kind by its key', () => {
    renderWithIcons(<EffectList items={[...START, { id: 'd', kind: 'other', name: 'D', on: true }]} kinds={KINDS} onChange={() => {}} />);
    // Each card also carries every kind's label unseen, to size the column; those are hidden from assistive tech.
    const seen = (text: string) => screen.getAllByText(text, { ignore: 'script, style, [aria-hidden="true"]' });
    expect(seen('Match')).toHaveLength(2);
    expect(seen('Weld')).toHaveLength(1);
    expect(seen('other')).toHaveLength(1);
    expect(screen.getAllByText('Weld').length).toBeGreaterThan(1);
  });

  it('sizes its kind column from two kinds that share a label without a key clash', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const twins = { ...KINDS, fuse: { label: 'Weld', color: 3 } };
    renderWithIcons(<EffectList items={START} kinds={twins} onChange={() => {}} />);
    expect(error.mock.calls.filter((c) => String(c[0]).includes('same key'))).toEqual([]);
    error.mockRestore();
  });

  it('draws each name as plain text, with no field to rename it, when not renamable', () => {
    renderWithIcons(<Held renamable={false} />);
    expect(screen.queryByRole('textbox', { name: 'Name of card 1' })).toBeNull();
    const list = screen.getByRole('group', { name: 'Stages' });
    expect(within(list).getByText('A').tagName).toBe('SPAN');
    expect(handle('A')).toBeTruthy();
  });

  it("draws the consumer's own header content after each card's name, open or not", () => {
    renderWithIcons(<Held renderHeaderEnd={(item) => <em>source of {item.name}</em>} />);
    const [first] = screen.getAllByRole('textbox');
    const tag = screen.getByText('source of A');
    expect(first!.compareDocumentPosition(tag) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('source of C')).toBeTruthy();
    expect(screen.queryByText('Settings of A')).toBeNull();
  });
});

it('widens edited fields while preserving each item variant', () => {
  type Item = { id: string; kind: 'source'; name: 'Source'; on: true; count: number }
    | { id: string; kind: 'filter'; name: string; on: boolean; filter: string };
  type Source = Extract<EffectListEdited<Item>, { kind: 'source' }>;
  expectTypeOf<Source['name']>().toEqualTypeOf<string>();
  expectTypeOf<Source['on']>().toEqualTypeOf<boolean>();
  expectTypeOf<Source['count']>().toEqualTypeOf<number>();
  expectTypeOf<(next: Item[]) => void>().not.toExtend<EffectListProps<Item>['onChange']>();
});

it('folds read-only cards with a pointer press', () => {
  renderWithIcons(<Held readOnly />);
  for (const open of [true, false]) {
    fireEvent.pointerDown(handle('A'), { pointerId: 1, button: 0 });
    fireEvent.pointerUp(document, { pointerId: 1 });
    fireEvent.click(handle('A'), { detail: 1 });
    expect(handle('A')).toHaveAttribute('aria-pressed', String(open));
  }
});

it('ends an active reorder when the list becomes read-only', () => {
  const onItems = vi.fn();
  const { rerender } = renderWithIcons(<Held onItems={onItems} />);
  stubRows();
  fireEvent.pointerDown(handle('A'), { pointerId: 1, button: 0, clientX: 10, clientY: 20 });
  fireEvent.pointerMove(document, { pointerId: 1, clientX: 10, clientY: 110 });
  const list = screen.getByRole('group', { name: 'Stages' });
  const marker = '[data-drop-before], [data-drop-after]';
  expect(list.querySelector(marker)).not.toBeNull();
  rerender(<Held readOnly onItems={onItems} />);
  expect(list.querySelector(marker)).toBeNull();
  rerender(<Held onItems={onItems} />);
  fireEvent.pointerUp(document, { pointerId: 1, clientX: 10, clientY: 110 });
  expect(onItems).not.toHaveBeenCalled();
});

it('preserves class-backed items through rename, switch, and solo edits', () => {
  class Effect implements EffectListItem {
    kind = 'match';

    constructor(public id: string, public name: string, public on: boolean) {}

    serialize() {
      return [this.id, this.name, this.on];
    }
  }
  const first = new Effect('a', 'A', true);
  const second = new Effect('b', 'B', true);
  const onChange = vi.fn<(items: EffectListEdited<Effect>[]) => void>();
  renderWithIcons(<EffectList items={[first, second]} kinds={KINDS} onChange={onChange} />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name of card 1' }), { target: { value: 'Bridge' } });
  expect(onChange.mock.lastCall?.[0][0]?.serialize()).toEqual(['a', 'Bridge', true]);
  expect(onChange.mock.lastCall?.[0][1]).toBe(second);
  fireEvent.click(screen.getByRole('switch', { name: 'Run A' }));
  expect(onChange.mock.lastCall?.[0][0]?.serialize()).toEqual(['a', 'A', false]);
  fireEvent.click(screen.getByRole('switch', { name: 'Run B' }), { altKey: true });
  expect(onChange.mock.lastCall?.[0][0]?.serialize()).toEqual(['a', 'A', false]);
  expect(first.serialize()).toEqual(['a', 'A', true]);
});

it('leaves the Alt+Down menu shortcut to a native select inside a card', () => {
  const onItems = vi.fn();
  renderWithIcons(<Held selected="a" onItems={onItems} renderBody={() => <select aria-label="Ease"><option>Linear</option></select>} />);
  expect(fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown', altKey: true })).toBe(true);
  expect(onItems).not.toHaveBeenCalled();
});
