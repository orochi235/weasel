import { describe, expect, it } from 'vitest';
import { asNodeId, type ChromeState } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { createConnectLayer } from './handle';

type Box = { x: number; y: number; width: number; height: number };

/** Two boxes of one height side by side, their right edges 20 world units apart. */
const BOXES: Record<string, Box> = {
  a: { x: 0, y: 0, width: 100, height: 50 },
  b: { x: 50, y: 0, width: 70, height: 50 },
};

const sceneOf = () => ({ get: (id: string) => (id in BOXES ? { data: { role: 'box' } } : undefined) }) as never;
const layer = createConnectLayer(sceneOf);

/** The chrome state a canvas builds: the union is the selected boxes' box while more than one is selected. */
function stateOf(selection: string[]): ChromeState {
  const boxes = selection.map((id) => BOXES[id]!);
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
  const right = Math.max(...boxes.map((b) => b.x + b.width)), bottom = Math.max(...boxes.map((b) => b.y + b.height));
  const state: ChromeState = {
    selection: selection.map(asNodeId),
    multiActive: selection.length > 1,
    boundsOf: (id: string) => BOXES[id] ?? null,
    unionBounds: selection.length > 1 ? { x, y, width: right - x, height: bottom - y } : null,
    modifiers: { shift: false, alt: false, ctrl: false, meta: false },
  };
  return state;
}

const viewAt = (s: number): View => ({ x: 0, y: 0, scale: { x: s, y: s } });
const fromOf = (hit: ReturnType<typeof layer.hitTest>) => (hit?.initialScratch as { from?: string } | undefined)?.from;

describe('connection handles beside a multi-selection', () => {
  it('leave out a handle that lands on the union\'s resize handle, so the resize handle takes the press', () => {
    // At 100%, a's handle is 20 px off its right edge: x 120, the union's right edge.
    expect(fromOf(layer.hitTest(120, 25, stateOf(['a', 'b']), viewAt(1), { width: 800, height: 600 }))).toBeUndefined();
    // b's handle clears the union's edge as a lone box's does.
    expect(fromOf(layer.hitTest(140, 25, stateOf(['a', 'b']), viewAt(1), { width: 800, height: 600 }))).toBe('b');
  });

  it('keep the handle on a box selected alone', () => {
    expect(fromOf(layer.hitTest(120, 25, stateOf(['a']), viewAt(1), { width: 800, height: 600 }))).toBe('a');
  });

  it('keep a handle that clears the union\'s handles at the zoom drawn', () => {
    // At 200%, a's handle is at world 110: 20 px from the union's edge on screen, clear of its 8 px handle.
    expect(fromOf(layer.hitTest(110, 25, stateOf(['a', 'b']), viewAt(2), { width: 800, height: 600 }))).toBe('a');
  });
});
