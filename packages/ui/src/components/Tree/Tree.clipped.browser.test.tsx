import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { createRef, type CSSProperties } from 'react';
import { Tree, type TreeDropHandle, type TreeNode } from '@weasel-js/ui/components/Tree';

// What of a tree its ancestors clip away takes no drop, checked where layout is real.

afterEach(cleanup);

const NODES: TreeNode[] = Array.from({ length: 20 }, (_, i) => ({ id: `n${i}`, label: `N${i}` }));

/** Whether a tree whose box runs past a 100px-high one around it takes a drop inside that box, and below it. */
function takes(outer: CSSProperties, inner: CSSProperties = {}) {
  const drop = createRef<TreeDropHandle>();
  render(
    <div data-testid="outer" style={{ height: 100, width: 200, ...outer }}>
      <div style={{ width: 200, ...inner }}><Tree aria-label="T" nodes={NODES} dropRef={drop} /></div>
    </div>,
  );
  const tree = screen.getByRole('tree').getBoundingClientRect();
  const box = screen.getByTestId('outer').getBoundingClientRect();
  expect(tree.bottom).toBeGreaterThan(box.bottom + 40);
  const at = (y: number) => drop.current!.targetAt({ x: tree.left + 30, y }) !== null;
  return { shown: at(box.top + 30), below: at(box.bottom + 20) };
}

test.each<[string, CSSProperties]>([
  ['scrolls', { overflowY: 'auto' }],
  ['hides its overflow', { overflow: 'hidden' }],
  ['clips it', { overflowY: 'clip' }],
  ['is drawn at another scale', { overflow: 'hidden', transform: 'scale(1.5)', transformOrigin: '0 0' }],
])('a box that %s hides the rows past its edge from a drop', (_, style) => {
  expect(takes(style)).toEqual({ shown: true, below: false });
});

test('a tree its ancestors do not clip takes a drop past them', () => {
  expect(takes({})).toEqual({ shown: true, below: true });
  cleanup();
  expect(takes({ overflow: 'hidden' }, { position: 'absolute' })).toEqual({ shown: true, below: true });
});
