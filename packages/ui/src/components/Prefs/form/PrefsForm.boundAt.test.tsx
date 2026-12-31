import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefControl } from '../leafDrawing/PrefControl';
import { PrefsForm } from './PrefsForm';

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    floor: { kind: 'number', name: 'Floor', description: '', default: 0 },
    size: { kind: 'number', name: 'Size', description: '', default: 50, min: 0, minAt: (read) => read('floor') as number },
  },
};

describe('a number leaf with a minAt', () => {
  it('holds a typed value to the bound read from the form\'s values', () => {
    const onChange = vi.fn();
    render(<PrefsForm layout="list" schema={SCHEMA} values={{ floor: 20, size: 50 }} onChange={onChange} />);
    const size = screen.getByLabelText('Size');
    fireEvent.change(size, { target: { value: '5' } });
    fireEvent.blur(size);
    expect(onChange).toHaveBeenLastCalledWith('size', 20);
  });
});

const OBJECT_SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    floor: { kind: 'number', name: 'Floor', description: '', default: 0 },
    stroke: {
      kind: 'object', name: 'Stroke', description: '', default: { width: 1 },
      children: {
        width: { kind: 'number', name: 'Width', description: '', default: 1, min: 0, minAt: (read) => read('floor') as number },
      },
    },
  },
};

describe('a field of an object leaf with a minAt', () => {
  it('holds a typed value to the bound read from the form\'s values', () => {
    const onChange = vi.fn();
    render(<PrefsForm layout="list" schema={OBJECT_SCHEMA} values={{ floor: 3, stroke: { width: 4 } }} onChange={onChange} />);
    const width = screen.getByLabelText('Width');
    fireEvent.change(width, { target: { value: '1' } });
    fireEvent.blur(width);
    expect(onChange).toHaveBeenLastCalledWith('stroke', { width: 3 });
  });
});

const LIST_SCHEMA: PrefGroup = {
  name: 'Preferences',
  children: {
    cap: { kind: 'number', name: 'Cap', description: '', default: 10 },
    sizes: {
      kind: 'list', name: 'Sizes', description: '', default: [5],
      item: { kind: 'number', name: 'Size', description: '', default: 5, max: 100, maxAt: (read) => read('cap') as number },
    } as PrefLeaf,
  },
};

describe('an entry of a list whose number item has a maxAt', () => {
  it('holds a typed value to the bound read from the form\'s values', () => {
    const onChange = vi.fn();
    render(<PrefsForm layout="list" schema={LIST_SCHEMA} values={{ cap: 10, sizes: [5] }} onChange={onChange} />);
    const entry = screen.getAllByRole('spinbutton').find((el) => (el as HTMLInputElement).value === '5')!;
    fireEvent.change(entry, { target: { value: '11' } });
    fireEvent.blur(entry);
    expect(onChange).toHaveBeenLastCalledWith('sizes', [10]);
  });
});

describe('a number with a minAt drawn by PrefControl', () => {
  it('holds a typed value to the bound read from `values`', () => {
    const onChange = vi.fn();
    render(<PrefControl pref={SCHEMA.children.size as PrefLeaf} path="size" value={50} values={{ floor: 20, size: 50 }} onChange={onChange} />);
    const size = screen.getByRole('spinbutton', { name: 'Size' });
    fireEvent.change(size, { target: { value: '5' } });
    fireEvent.blur(size);
    expect(onChange).toHaveBeenLastCalledWith(20);
  });
});
