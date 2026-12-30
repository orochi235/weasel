import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PathPicker, type PathPickerItem } from './PathPicker';
import { pathTo, treeOf } from './pathTree';

const ITEMS: PathPickerItem[] = [
  { value: 'all', label: 'All' },
  { value: 'ui', label: 'ui', parent: 'weasel' },
  { value: 'skulkr', label: 'skulkr', parent: 'all' },
  { value: 'weasel', label: 'weasel', parent: 'all' },
  { value: 'slider', label: 'ui.Slider', parent: 'ui' },
];
const press = (el: HTMLElement) => fireEvent.click(el, { detail: 1 });
const button = (name: string) => screen.getByRole('button', { name });

function Picker({ start = 'ui', went = () => {}, note }: { start?: string; went?: (to: string) => void; note?: (value: string) => string | undefined }) {
  const [value, setValue] = useState(start);
  return <PathPicker aria-label="Place" items={ITEMS} value={value} note={note} onChange={(to) => { went(to); setValue(to); }} />;
}

describe('PathPicker', () => {
  it('is the path down to where the reader is, the last of it opening a menu', () => {
    render(<Picker />);
    expect(screen.getByRole('group', { name: 'Place' })).toBeInTheDocument();
    expect(screen.getAllByRole('button').map((el) => el.textContent)).toEqual(['All', 'weasel', 'ui']);
    expect(button('ui')).toHaveAttribute('aria-haspopup', 'menu');
  });

  it('goes to a place on the way, and keeps the focus the button it left had', () => {
    const went = vi.fn();
    render(<Picker went={went} />);
    button('weasel').focus();
    fireEvent.click(button('weasel'));
    expect(went.mock.calls).toEqual([['weasel']]);
    expect(screen.getAllByRole('button').map((el) => el.textContent)).toEqual(['All', 'weasel']);
    expect(button('weasel')).toHaveFocus();
  });

  it('lists every place under the one it is in, a step in, marking where the reader is and what each has to say', () => {
    render(<Picker note={(value) => (value === 'weasel' ? '2 set here' : undefined)} />);
    press(button('ui'));
    const rows = screen.getAllByRole('menuitem');
    expect(rows.map((el) => [el.textContent, el.style.getPropertyValue('--menu-row-depth')])).toEqual([
      ['All', ''], ['skulkr', '1'], ['weasel2 set here', '1'], ['ui', '2'], ['ui.Slider', '3'],
    ]);
    expect(rows.map((el) => el.getAttribute('aria-current'))).toEqual([null, null, null, 'true', null]);
  });

  it('goes to one picked, and says nothing of the one it is at', () => {
    const went = vi.fn();
    render(<Picker went={went} />);
    press(button('ui'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'ui' }));
    expect(went).not.toHaveBeenCalled();
    press(button('ui'));
    fireEvent.click(screen.getByRole('menuitem', { name: 'ui.Slider' }));
    expect(went.mock.calls).toEqual([['slider']]);
  });

  it('goes nowhere while disabled', () => {
    render(<PathPicker aria-label="Place" items={ITEMS} value="ui" onChange={() => {}} disabled />);
    for (const each of screen.getAllByRole('button')) expect(each).toBeDisabled();
  });
});

describe('the tree of places', () => {
  const node = (value: string, parent?: string) => ({ value, ...(parent === undefined ? {} : { parent }) });
  const shape = (items: { value: string; parent?: string }[]) => treeOf(items).map(({ item, depth }) => `${depth}${item.value}`);

  it('puts one whose parent is no item at the top', () => {
    expect(shape([node('b', 'gone'), node('a', 'b')])).toEqual(['0b', '1a']);
  });

  it('lists each place of a loop of parents once', () => {
    expect(shape([node('a', 'b'), node('b', 'a'), node('c', 'c')])).toEqual(['0a', '1b', '0c']);
    expect(pathTo([node('a', 'b'), node('b', 'a')], 'a').map(({ value }) => value)).toEqual(['b', 'a']);
  });

  it('has no path to a place it does not list', () => {
    expect(pathTo([node('a')], 'z')).toEqual([]);
  });
});
