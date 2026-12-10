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
});
