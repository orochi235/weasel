import { createElement } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { View } from '@weasel-js/core';
import { ScrollingGridDemo } from '../ScrollingGridDemo';

const held = vi.hoisted(() => ({ views: [] as View[] }));
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    SceneCanvas: (props: object) =>
      createElement(core.SceneCanvas, { ...props, onViewChange: (v: View) => held.views.push(v) } as never),
  };
});

afterEach(cleanup);

describe('ScrollingGridDemo', () => {
  it('mounts its scrolling grid', () => {
    const { container } = render(<ScrollingGridDemo />);
    expect(container.querySelector('canvas')).not.toBeNull();
  });

  it('moves the view on a wheel over the margin beside the grid, as its description says', () => {
    held.views = [];
    const { container } = render(<ScrollingGridDemo />);
    const before = held.views.length;
    fireEvent.wheel(container.querySelector('canvas')!, { deltaY: 100, clientX: 10, clientY: 10 });
    expect(held.views.length).toBeGreaterThan(before);
    expect(held.views.at(-1)).not.toEqual(held.views[before - 1] ?? { x: 0, y: 0, scale: { x: 1, y: 1 } });
  });
});
