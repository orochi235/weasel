import { describe, expect, it } from 'vitest';
import { pushOwner } from './scopeNode';

describe('pushOwner', () => {
  it('releases its own entry of a value pushed twice, leaving the later push on top', () => {
    const stack: string[] = [];
    const first = pushOwner(stack, 't');
    pushOwner(stack, 'u');
    pushOwner(stack, 't');
    first();
    expect(stack).toEqual(['u', 't']);
  });
});
