import type { Rulers } from '@weasel-js/guides';
import { describe, expect, it } from 'vitest';
import { guideLine } from './CameraRulers';

const rulers = {
  get: () => ({ view: { x: 0, y: 0, scale: { x: 1, y: 1 } } }),
} as unknown as Rulers;
const size = { width: 400, height: 300 };

describe('guideLine', () => {
  it('draws a guide with no span across the viewport', () => {
    expect(guideLine({ id: 'g', axis: 'x', offset: 80 }, rulers, size)).toEqual({
      x1: 80,
      x2: 80,
      y1: 0,
      y2: 300,
    });
  });

  it('draws a spanned guide over its span alone, where the rulers take a press on it', () => {
    const vertical = { id: 'v', axis: 'x' as const, offset: 80, span: { min: 50, max: 100 } };
    expect(guideLine(vertical, rulers, size)).toEqual({ x1: 80, x2: 80, y1: 50, y2: 100 });
    const horizontal = { id: 'h', axis: 'y' as const, offset: 40, span: { min: 10, max: 30 } };
    expect(guideLine(horizontal, rulers, size)).toEqual({ x1: 10, x2: 30, y1: 40, y2: 40 });
  });
});
