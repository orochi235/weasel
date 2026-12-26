import { describe, expect, it } from 'vitest';
import { makeEditAnchorsDep } from './testUtils';

describe('makeEditAnchorsDep', () => {
  it('selects the anchors an edit leaves selected once it lands', () => {
    const dep = makeEditAnchorsDep({ applyEdit: () => true });
    expect(dep.applyEdit('node-a', [], 'Edit', undefined, undefined, [1, 2])).toBe(true);
    expect([...dep.selectedAnchors]).toEqual([1, 2]);
  });

  it('leaves the selection, and answers the refusal, when the edit is refused', () => {
    const dep = makeEditAnchorsDep({ applyEdit: () => false });
    dep.setSelectedAnchors([0]);
    expect(dep.applyEdit('node-a', [], 'Edit', undefined, undefined, [1, 2])).toBe(false);
    expect([...dep.selectedAnchors]).toEqual([0]);
  });
});
