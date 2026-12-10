import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { renderHook } from '@testing-library/react';
import { Tooltip } from '../components/Tooltip/Tooltip';
import { useAnchorNudge } from './rectAnchor';

describe('RectAnchor', () => {
  it('lets a tooltip anchored to a rect render on the server', () => {
    expect(() => renderToString(<Tooltip open={false} anchorRect={{ x: 10, y: 10, width: 0, height: 0 }}>Tip</Tooltip>)).not.toThrow();
  });

  it('sizes the anchor apart from its start after each of three moves, which one observer delivery may hold', () => {
    const { result, rerender } = renderHook(({ x }) => useAnchorNudge({ x, y: 0, width: 10, height: 10 }), { initialProps: { x: 0 } });
    const start = result.current;
    for (const x of [1, 2, 3]) {
      rerender({ x });
      expect(result.current).not.toBe(start);
    }
  });
});
