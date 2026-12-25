import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { ResizeHandleProps } from './ResizeHandle';
import { BottomDrawer } from './ResizeHandle.stories';
import s from './ResizeHandle.stories.module.css';

// Whether the drawer is as tall as the handle reports is layout, which jsdom does not do.

afterEach(cleanup);

function Drawer({ value }: { value: number }) {
  return BottomDrawer.render!({ ...BottomDrawer.args, value } as ResizeHandleProps, {} as never);
}

it('draws the bottom drawer at the height the handle reports, up to its max, inside the column', () => {
  for (const value of [40, 80, 200]) {
    const { container } = render(<Drawer value={value} />);
    const drawer = container.querySelector<HTMLElement>(`.${s.drawer}`)!;
    const column = container.querySelector<HTMLElement>(`.${s.column}`)!;
    expect(drawer.getBoundingClientRect().height).toBe(value);
    expect(column.scrollHeight).toBeLessThanOrEqual(column.clientHeight);
    cleanup();
  }
});
