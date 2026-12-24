import { describe, it, expect } from 'vitest';
import { itemListFaceOf } from './domItemList';

describe('itemListFaceOf', () => {
  it('reads a null empty state as the default dash ItemList draws for it', () => {
    expect(itemListFaceOf({ props: { rows: [], empty: null } }).empty).toBeUndefined();
    expect(itemListFaceOf({ props: { rows: [] } }).empty).toBeUndefined();
    expect(itemListFaceOf({ props: { rows: [], empty: 'None' } }).empty).toBe('None');
  });

  it('measures no trailing cell for a row whose trailing renders nothing', () => {
    const face = itemListFaceOf({ props: { rows: [{ id: 'a', label: 'A', trailing: false }] } });
    expect(face.rows[0]!.trailingWidth).toBeUndefined();
  });

  it('reads the cuts, their labels, the group heads, and the axis ItemList draws', () => {
    const group = { index: 1, ids: ['b'], cut: 'b' };
    const face = itemListFaceOf({
      props: {
        rows: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], axis: 'x', cuts: ['b'], minGroup: 0, onCutsChange: () => {},
        cutLabel: (g) => `after ${g.index}`, renderGroup: (g) => <b>Group {g.index}</b>,
      },
    });
    expect(face.axis).toBe('x');
    expect(face.cuts).toMatchObject({ names: ['b'], minGroup: 0, editable: true });
    expect(face.cuts!.label!(group)).toBe('after 1');
    expect(face.head!(group)).toBe('Group 1');
  });

  it('takes a head\'s size from headSize where it is given', () => {
    const face = itemListFaceOf({ props: { rows: [{ id: 'a', label: 'A' }], renderGroup: () => <i /> }, headSize: () => ({ width: 4, height: 6 }) });
    expect(face.head!({ index: 0, ids: ['a'], cut: null })).toEqual({ width: 4, height: 6 });
    expect(itemListFaceOf({ props: { rows: [{ id: 'a', label: 'A' }] } }).head).toBeUndefined();
  });
});

it('uses a supplied content size for a multiline empty message', () => {
  const size = { width: 100, height: 24 };
  const face = itemListFaceOf({
    props: { rows: [], empty: <>No layers<br />Try another filter</> },
    emptySize: () => size,
  });
  expect(face.empty).toEqual(size);
});
