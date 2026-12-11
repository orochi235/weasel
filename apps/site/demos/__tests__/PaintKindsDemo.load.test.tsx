import { createElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { DrawCommand } from '@weasel-js/renderer';
import { PaintKindsDemo } from '../PaintKindsDemo';

const held = vi.hoisted(() => ({ draw: [] as DrawCommand[] }));
vi.mock('@weasel-js/renderer', async (importOriginal) => {
  const renderer = await importOriginal<typeof import('@weasel-js/renderer')>();
  return {
    ...renderer,
    commandPaint: () => null,
  };
});
vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    DrawCanvas: (props: { draw: DrawCommand[] }) => {
      held.draw = props.draw;
      return createElement(core.DrawCanvas, props as never);
    },
  };
});

describe('PaintKindsDemo, failing paths', () => {
  it('draws no fill with an undefined paint', () => {
    render(<PaintKindsDemo />);
    expect(held.draw.length).toBeGreaterThan(0);
    for (const cmd of held.draw) {
      if ('fill' in cmd && cmd.fill) expect(cmd.fill.paint).toBeDefined();
    }
  });
});
