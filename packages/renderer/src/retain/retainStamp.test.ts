import { describe, expect, it } from 'vitest';
import { getMarker, registerMarker } from '@weasel-js/stroke';
import { sameStamp } from './retainedKey';
import { retainStampFor } from './retainStamp';

describe('retainStampFor', () => {
  it('moves when a marker is overridden, so retained marker heads redraw', () => {
    const before = retainStampFor([]);
    const dispose = registerMarker({ ...getMarker('arrow')!, id: 'arrow' });
    try {
      expect(sameStamp(before, retainStampFor([]))).toBe(false);
    } finally {
      dispose();
    }
  });
});
