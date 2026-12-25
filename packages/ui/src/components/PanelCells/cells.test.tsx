import { describe, expect, it } from 'vitest';
import type { PrefLeaf } from '@weasel-js/prefs';
import { renderCells, type LeafCell } from './cells';
import type { LeafContext } from './renderContext';

const num = (name: string): PrefLeaf => ({ kind: 'number', name, description: '', default: 0 }) as PrefLeaf;
const cell = (key: string, drawn: boolean): LeafCell => ({
  key, leaf: num(key), ctx: { path: key, pref: num(key) } as LeafContext, ariaLabel: key, render: () => (drawn ? key : null),
  pair: { key: 'data.w', label: 'Size' },
});

describe('renderCells', () => {
  it('names only the leaves a paired row still draws, so its reset leaves out one whose renderer opted out', () => {
    expect(renderCells([cell('data.w', true), cell('data.h', false)]).flatMap((c) => c.drawn)).toEqual(['data.w']);
  });
});
