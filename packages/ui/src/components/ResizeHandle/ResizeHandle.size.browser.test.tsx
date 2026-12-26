import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ResizeHandle } from './ResizeHandle';

// How much room the handle takes is layout, which jsdom does not do. No stylesheet but the handle's own is loaded,
// so the page keeps the default content-box sizing.

afterEach(cleanup);

it('takes 4px across in either orientation, its border included', () => {
  const { getByRole } = render(
    <div>
      <div style={{ display: 'flex', height: 100 }}>
        <div style={{ width: 50 }} />
        <ResizeHandle value={50} min={0} max={100} onInput={() => {}} aria-label="Across" />
        <div style={{ flex: 1 }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', width: 100 }}>
        <div style={{ height: 50 }} />
        <ResizeHandle orientation="horizontal" value={50} min={0} max={100} onInput={() => {}} aria-label="Down" />
        <div style={{ flex: 1 }} />
      </div>
    </div>,
  );
  expect(getByRole('separator', { name: 'Across' }).getBoundingClientRect().width).toBe(4);
  expect(getByRole('separator', { name: 'Down' }).getBoundingClientRect().height).toBe(4);
});
