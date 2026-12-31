import { describe, expect, it } from 'vitest';
import { createMarkGesture } from '../markModel/markGesture';
import { selectionBar, selectionToRestyle } from './paletteSelection';
import { createMarkStore } from '../records/store';
import type { AnnotationsApi } from '../types';

const TARGETS = [{ id: 'pane', content: { width: 100, height: 100 } }];
const FRAC = { x: 0.1, y: 0.1, width: 0.2, height: 0.2 };
const NO_MEANING = () => undefined;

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
      { trialId: 't1', store: one.store, meaning: NO_MEANING },
      { trialId: 't2', store: two.store, meaning: NO_MEANING },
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
        { trialId: 't1', store: one.store, meaning: NO_MEANING },
        { trialId: 't2', store: idle, meaning: NO_MEANING },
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
    const sameIds = (trialId: string) => ({
      trialId,
      marks: [{ store: one.store, mark }],
      meaning: undefined,
    });
    selectionBar(sameIds('t1'), spy)?.onChange('width', 3);
    selectionBar(sameIds('t2'), spy)?.onChange('width', 4);
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("offers no color for a mark its status paints, and leaves that mark's color alone", () => {
    const store = createMarkStore({ targets: () => TARGETS });
    const flagged = store.add({ target: 'pane', kind: 'rect', frac: FRAC, status: 'bad' });
    const plain = store.add({ target: 'pane', kind: 'rect', frac: FRAC });
    const meaning = { statuses: [{ id: 'bad', label: 'Bad', color: '#e5484d' }] };
    const pick = (ids: string[]) => {
      store.setSelection(ids);
      return selectionToRestyle([{ trialId: 't', store, meaning: () => meaning }], 't');
    };
    expect(
      Object.keys(selectionBar(pick([flagged]), createMarkGesture('t'))?.schema.children ?? {}),
    ).not.toContain('color');
    selectionBar(pick([flagged, plain]), createMarkGesture('t'))?.onChange('color', '#00ff00');
    expect(store.get(flagged)?.color).toBeUndefined();
    expect(store.get(plain)?.color).toBe('#00ff00');
  });
});
