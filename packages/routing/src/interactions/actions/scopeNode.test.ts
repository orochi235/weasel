import { describe, expect, it } from 'vitest';
import { pushOwner, ScopeNode } from './scopeNode';

class Node extends ScopeNode<Node> {}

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

describe('ScopeNode.leaf', () => {
  it('passes over a yoke holding only an empty yoke, to the canvas mounted before it', () => {
    const root = new Node(null, true);
    const canvas = new Node(root, false);
    canvas.mount();
    const yoke = new Node(root, true);
    yoke.mount();
    new Node(yoke, true).mount();
    expect(root.leaf()).toBe(canvas);
  });
});
