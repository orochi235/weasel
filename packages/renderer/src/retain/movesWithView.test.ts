import { describe, expect, it } from 'vitest';
import { getMarker, registerMarker } from '@weasel-js/stroke';
import type { DrawCommand } from '../DrawCommand';
import { movesWithView } from './movesWithView';

const path = (): DrawCommand => ({
  kind: 'path',
  path: { kind: 'polyline', points: [0, 0, 50, 0] },
  stroke: { paint: { color: '#000' }, width: 2, markerEnd: 'test-screen-head' },
} as unknown as DrawCommand);

describe('movesWithView, marker heads', () => {
  it('holds a path still whose marker head paints in screen units, and moves it once the head paints locally', () => {
    const arrow = getMarker('arrow')!;
    const screen = registerMarker({
      ...arrow, id: 'test-screen-head',
      fill: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, stops: [] },
    });
    try {
      const cmds = [path()];
      expect(movesWithView(cmds, true)).toBe(false);
      const local = registerMarker({ ...arrow, id: 'test-screen-head', fill: 'line' });
      try {
        expect(movesWithView(cmds, true)).toBe(true);
      } finally {
        local();
      }
    } finally {
      screen();
    }
  });
});
