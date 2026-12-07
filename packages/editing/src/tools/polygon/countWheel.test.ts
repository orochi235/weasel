import { describe, it, expect } from 'vitest';
import { matchModifiers, type ModSpec } from '@weasel-js/gestures';
import { createPolygonTool } from './usePolygonTool';
import { createStarTool } from '../star/useStarTool';

const held = (mods: { alt?: boolean; shift?: boolean }) => ({ altKey: !!mods.alt, shiftKey: !!mods.shift, ctrlKey: false, metaKey: false });

describe.each([
  ['polygon', createPolygonTool(), 'polygon.adjustSides'],
  ['star', createStarTool(), 'star.adjustPoints'],
])('the %s tool wheel while Alt draws from the center', (_name, tool, countAction) => {
  /** The action the first wheel binding admitting these modifiers runs. */
  const wheelFor = (mods: { alt?: boolean; shift?: boolean }) =>
    tool.bindings?.find((b) => b.spec.kind === 'wheel' && matchModifiers(held(mods), (b.spec as { mods?: ModSpec }).mods, true))?.actionId;

  it('steps the count with Alt held, as without', () => {
    expect(wheelFor({})).toBe(countAction);
    expect(wheelFor({ alt: true })).toBe(countAction);
  });

  it('rotates on Shift+wheel with Alt held, as without', () => {
    expect(wheelFor({ shift: true })).toBe('insert.rotate');
    expect(wheelFor({ shift: true, alt: true })).toBe('insert.rotate');
  });
});
