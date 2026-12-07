import { describe, expect, it } from 'vitest';
import { createMarkGesture } from './markGesture';
import { selectionBar, selectionToRestyle } from './paletteSelection';
import { createMarkStore } from './store';
import type { AnnotationsApi } from './types';

const TARGETS = [{ id: 'pane', content: { width: 100, height: 100 } }];
const FRAC = { x: 0.1, y: 0.1, width: 0.2, height: 0.2 };

function trialWithSelection(): { store: AnnotationsApi; id: string } {
  const store = createMarkStore({ targets: () => TARGETS });
  const id = store.add({ target: 'pane', kind: 'rect', frac: FRAC, width: 2 });
  store.setSelection([id]);
  return { store, id };
}

describe('the selection the palette restyles', () => {
  it("restyles only the focused trial's marks when several trials have a selection", () => {
    const one = trialWithSelection();
    const two = trialWithSelection();
    const entries = [
      { trialId: 't1', store: one.store },
      { trialId: 't2', store: two.store },
    ];
    const selection = selectionToRestyle(entries, 't2');
    expect(selection?.trialId).toBe('t2');
    selectionBar(selection, createMarkGesture('test'))?.onChange('width', 7);
    expect(two.store.get(two.id)?.width).toBe(7);
    expect(one.store.get(one.id)?.width).toBe(2);
    // So one Undo in that trial takes the whole edit back.
    two.store.undo();
    expect(two.store.get(two.id)?.width).toBe(2);
  });

  it('takes the one trial with a selection when the focused trial has none', () => {
    const one = trialWithSelection();
    const idle = createMarkStore({ targets: () => TARGETS });
    const selection = selectionToRestyle(
      [
        { trialId: 't1', store: one.store },
        { trialId: 't2', store: idle },
      ],
      't2',
    );
    expect(selection?.trialId).toBe('t1');
  });

  it('starts a new undo step when the selection moves to another trial holding the same mark ids', () => {
    const one = trialWithSelection();
    const gesture = createMarkGesture('test');
    const keys: string[] = [];
    const spy = (field: string, scope: string): string => {
      const key = gesture(field, scope);
      keys.push(key);
      return key;
    };
    const mark = one.store.get(one.id);
    if (!mark) throw new Error('no mark');
    // Two trials restored from one save: the same mark id in each.
    const sameIds = (trialId: string) => ({ trialId, marks: [{ store: one.store, mark }] });
    selectionBar(sameIds('t1'), spy)?.onChange('width', 3);
    selectionBar(sameIds('t2'), spy)?.onChange('width', 4);
    expect(keys[0]).not.toBe(keys[1]);
  });
});
