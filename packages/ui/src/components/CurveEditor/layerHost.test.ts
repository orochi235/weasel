import { describe, expect, it } from 'vitest';
import { createControlEdits } from '@weasel-js/ui-input';
import { openLayer, type LayerEntry } from './layerHost';

function entryOf(initial: number): LayerEntry {
  let value = initial;
  const entry = {
    layer: { id: 'n', render: () => null },
    state: value,
    el: null,
  } as unknown as LayerEntry;
  entry.edits = createControlEdits<unknown>({
    value: () => value,
    callbacks: () => ({ onInput: (next) => { value = next as number; }, onChange: (next) => { value = next as number; } }),
    refuses: () => false,
    redraw: () => {},
  });
  return entry;
}

describe('openLayer', () => {
  it('holds the edit on its entry only while it is open, however it ends', () => {
    const ends: Array<(e: NonNullable<ReturnType<typeof openLayer>>) => void> = [
      (e) => { e.input(2); e.commit(); },
      (e) => { e.input(2); e.cancel(); },
      (e) => e.commit(),
      (e) => e.cancel(),
    ];
    for (const end of ends) {
      const entry = entryOf(1);
      const edit = openLayer(entry, () => {})!;
      expect(entry.opened).toBeDefined();
      end(edit);
      expect(edit.open).toBe(false);
      expect(entry.opened).toBeUndefined();
    }
  });

  it('puts back the value the edit was rebased to', () => {
    const entry = entryOf(1);
    const edit = openLayer(entry)!;
    edit.input(2);
    edit.rebase(5);
    expect(edit.from).toBe(5);
    edit.cancel();
    expect(entry.edits.shown()).toBe(5);
    expect(entry.opened).toBeUndefined();
  });

  it('keeps a newer edit when an older one closes again', () => {
    const entry = entryOf(1);
    const first = openLayer(entry)!;
    first.commit();
    const second = openLayer(entry)!;
    first.cancel();
    expect(entry.opened?.edit.open).toBe(true);
    second.cancel();
    expect(entry.opened).toBeUndefined();
  });
});
