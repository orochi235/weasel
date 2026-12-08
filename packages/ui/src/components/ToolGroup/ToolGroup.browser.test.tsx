import '@weasel-js/theme/tokens.css';
// The tiling's sheet loads ahead of ToolGroup's, the order in which a tie on specificity would go to the flex line.
import '../../tiling.module.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { ToolGroup } from '@weasel-js/ui/components/ToolGroup';

afterEach(cleanup);

test('a group with columns lays its buttons in a grid, whichever sheet loads last', () => {
  render(
    <ToolGroup aria-label="Tools" columns={2}>
      {['a', 'b', 'c', 'd'].map((n) => <button key={n} type="button">{n}</button>)}
    </ToolGroup>,
  );
  expect(getComputedStyle(screen.getByRole('group', { name: 'Tools' })).display).toBe('grid');
  const top = (n: string) => screen.getByRole('button', { name: n }).getBoundingClientRect().top;
  expect(top('b')).toBe(top('a'));
  expect(top('c')).toBeGreaterThan(top('a'));
});
