import { describe, expect, it } from 'vitest';
import { withUniqueIds } from './gridCells';

describe('withUniqueIds', () => {
  it('numbers a repeated key past one another row already spells', () => {
    const ids = withUniqueIds([{ key: 'a' }, { key: 'a' }, { key: 'a#1' }]).map((r) => r.id);
    expect(ids).toEqual(['a', 'a#2', 'a#1']);
  });
});
