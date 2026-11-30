import { describe, it, expect } from 'vitest';
import { anchorStateFrom } from './affordanceAt';
import { makeEditAnchorsDep } from 'interactions/actions/testUtils';

describe('anchorStateFrom', () => {
  it("reads the dep's empty id as no path being edited", () => {
    const dep = makeEditAnchorsDep({ editingId: '' });
    expect(anchorStateFrom(() => ({ get: () => dep }))()?.editingId).toBeNull();
  });
});
