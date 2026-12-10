import { describe, expect, it } from 'vitest';
import { viewForKey } from './overviewKeys';

// A camera at zoom 2 over a 400×300 host: a visible rect 200×150 world units wide.
const view = { x: 100, y: 50, scale: { x: 2, y: 2 } };
const host = { width: 400, height: 300 };

describe('viewForKey', () => {
  it('moves the visible rect a tenth of its extent for each arrow', () => {
    expect(viewForKey('ArrowRight', view, host, null)).toMatchObject({ x: 120, y: 50 });
    expect(viewForKey('ArrowLeft', view, host, null)).toMatchObject({ x: 80, y: 50 });
    expect(viewForKey('ArrowDown', view, host, null)).toMatchObject({ x: 100, y: 65 });
    expect(viewForKey('ArrowUp', view, host, null)).toMatchObject({ x: 100, y: 35 });
  });

  it('centers the visible rect on the content for Home', () => {
    const content = { x: 0, y: 0, width: 400, height: 300 };
    expect(viewForKey('Home', view, host, content)).toEqual({ x: 100, y: 75, scale: view.scale });
  });

  it('answers no other key, and nothing before the host has a size', () => {
    expect(viewForKey('a', view, host, null)).toBeNull();
    expect(viewForKey('ArrowRight', view, null, null)).toBeNull();
  });
});
