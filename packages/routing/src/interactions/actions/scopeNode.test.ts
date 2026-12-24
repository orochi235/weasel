import { describe, expect, it } from 'vitest';
import { ScopeNode } from './scopeNode';

class Node extends ScopeNode<Node> {}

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

  const mounted = (parent: Node, descends = false): Node & { unmount: () => void } => {
    const n = new Node(parent, descends);
    return Object.assign(n, { unmount: n.mount() });
  };

  it('falls back to the canvas activated before the one that left, not to the newest mounted', () => {
    const root = new Node(null, true);
    const [a, b] = [mounted(root), mounted(root)];
    mounted(root);
    a.activate();
    b.activate();
    b.unmount();
    expect(root.leaf()).toBe(a);
  });

  it('falls back across a yoke to the canvas activated before', () => {
    const root = new Node(null, true);
    const yoke = mounted(root, true);
    const a = mounted(yoke);
    mounted(yoke);
    const b = mounted(root);
    a.activate();
    b.activate();
    b.unmount();
    expect(root.leaf()).toBe(a);
  });

  it.each(['the root', 'a yoke'])('answers an outer canvas activated after the one nested in it, under %s', (under) => {
    const root = new Node(null, true);
    const outer = mounted(under === 'a yoke' ? mounted(root, true) : root);
    const nested = mounted(outer);
    nested.activate();
    expect(root.leaf()).toBe(nested);
    outer.activate();
    expect(root.leaf()).toBe(outer);
    expect(nested.isActive()).toBe(false);
  });

  it('answers a root canvas activated after the one nested in it', () => {
    const root = new Node(null, false);
    const nested = mounted(root);
    nested.activate();
    root.activate();
    expect(nested.isActive()).toBe(false);
  });

  it('answers the last member used when their yoke itself is activated', () => {
    const root = new Node(null, true);
    const yoke = mounted(root, true);
    const a = mounted(yoke);
    mounted(yoke);
    a.activate();
    yoke.activate();
    expect(root.leaf()).toBe(a);
  });

  it('counts an activation made before the canvas mounted', () => {
    const root = new Node(null, true);
    const a = new Node(root, false);
    a.activate();
    a.mount();
    mounted(root);
    expect(root.leaf()).toBe(a);
  });
});
