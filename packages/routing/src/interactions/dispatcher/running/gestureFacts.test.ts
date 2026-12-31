import { describe, expect, it } from 'vitest';
import { beginFacts, sampleRelease } from './gestureFacts';
import type { InputEvent } from '../routes/matcher';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('sampleRelease', () => {
  it('puts a seen release on the trail, and leaves off one the page never saw', () => {
    const facts = beginFacts({ kind: 'pointerdown', x: 0, y: 0, clientX: 0, clientY: 0, ...MODS });
    sampleRelease(facts, { kind: 'pointerup', x: 300, y: 300, unseen: true, ...MODS } as InputEvent & { kind: 'pointerup' });
    expect(facts.points).toEqual([{ x: 0, y: 0 }]);
    sampleRelease(facts, { kind: 'pointerup', x: 10, y: 5, ...MODS } as InputEvent & { kind: 'pointerup' });
    expect(facts.points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 5 }]);
  });
});
