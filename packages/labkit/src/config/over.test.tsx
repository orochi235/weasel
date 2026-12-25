import { act, renderHook } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { requireValue } from '../testing/require';
import { overValuesIn, useOverAccess, withOverValues } from './over';

const over: PrefGroup = {
  name: 'Preferences',
  children: {
    view: {
      name: 'View',
      children: {
        grid: {
          kind: 'boolean',
          name: 'Show grid',
          description: '',
          default: true,
        } as PrefLeaf,
      },
    },
  },
};

describe('useOverAccess', () => {
  it('keeps what an instrument writes outside a lab', () => {
    const { result } = renderHook(() => useOverAccess(over));
    expect(requireValue(result.current).read('view.grid')).toBe(true);
    act(() => requireValue(result.current).set('view.grid', false));
    expect(requireValue(result.current).read('view.grid')).toBe(false);
  });
});

describe('withOverValues', () => {
  it('keeps a value the trial cleared over the lab’s', () => {
    const out = withOverValues(
      { size: undefined, view: { a: 1 } },
      { size: 20, view: { a: 2, b: 3 } },
    );
    expect(Object.hasOwn(out, 'size')).toBe(true);
    expect(out.size).toBeUndefined();
    expect(out.view).toEqual({ a: 1, b: 3 });
  });

  it('keeps a leaf that is not an object whole, as the trial holds it', () => {
    const schema: PrefGroup = {
      name: 'Preferences',
      children: {
        colors: {
          kind: 'map',
          name: 'Colors',
          description: '',
          default: {},
        } as unknown as PrefLeaf,
      },
    };
    const out = withOverValues({ colors: { a: 'red' } }, { colors: { b: 'blue' } }, schema);
    expect(out.colors).toEqual({ a: 'red' });
  });
});

describe('a schema drawn over, as a group or as a section', () => {
  const leaf = (kind: string, extra: object = {}): PrefLeaf =>
    ({ kind, name: kind, description: '', default: undefined, ...extra }) as unknown as PrefLeaf;
  const style = () => leaf('object', { default: {}, children: { color: leaf('string') } });
  const asGroup: PrefGroup = {
    name: '',
    children: {
      colors: leaf('map', { default: {} }),
      view: { name: 'View', children: { grid: leaf('boolean') } },
      style: style(),
    },
  };
  const asSection: PrefSection = {
    name: '',
    members: {
      colors: leaf('map', { default: {} }),
      inner: { name: 'Inner', members: { 'view.grid': leaf('boolean') } },
      style: style(),
    },
  };

  it.each([
    ['group', asGroup],
    ['section', asSection],
  ] as const)('keeps a map the trial holds whole beside the lab’s (%s)', (_, over) => {
    const out = withOverValues(
      { colors: { a: 'red' }, view: { grid: true }, style: { color: 'red' } },
      { colors: { b: 'blue' }, view: { extra: 1 }, style: { opacity: 0.5 } },
      over,
    );
    expect(out.colors).toEqual({ a: 'red' });
    expect(out.view).toEqual({ grid: true, extra: 1 });
    expect(out.style).toEqual({ color: 'red', opacity: 0.5 });
  });

  it.each([
    ['group', asGroup],
    ['section', asSection],
  ] as const)(
    'copies each stored value its leaves hold, an object leaf’s whole (%s)',
    (_, over) => {
      const values = {
        view: { grid: false, other: 1 },
        style: { color: 'red', opacity: 0.5 },
        elsewhere: { x: 1 },
      };
      expect(overValuesIn(values, over)).toEqual({
        view: { grid: false },
        style: { color: 'red', opacity: 0.5 },
      });
    },
  );

  it('gives a longer section key what lies under it', () => {
    const over: PrefSection = {
      name: '',
      members: { style: style(), 'style.colors': leaf('map', { default: {} }) },
    };
    const out = withOverValues(
      { style: { colors: { a: 'red' } } },
      { style: { colors: { b: 'blue' }, color: 'x' } },
      over,
    );
    expect(out.style).toEqual({ colors: { a: 'red' }, color: 'x' });
  });
});
