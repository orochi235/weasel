import { describe, expect, it } from 'vitest';
import { createControlEdits } from './controlEdits';

function control(live = true) {
  const sent: string[] = [];
  let value = 1;
  let refuses = false;
  const edits = createControlEdits<number>({
    value: () => value,
    callbacks: () => ({
      ...(live ? { onInput: (next: number) => { value = next; sent.push(`input ${next}`); } } : {}),
      onChange: (next) => { value = next; sent.push(`change ${next}`); },
      onCancel: () => { sent.push('cancel'); },
    }),
    refuses: () => refuses,
    redraw: () => {},
  });
  return { edits, sent, refuse: () => { refuses = true; } };
}

describe('commit', () => {
  it('ends the open edit where it has reached, and takes no more of it', () => {
    for (const [live, want] of [[true, ['input 5', 'change 5']], [false, ['change 5']]] as const) {
      const { edits, sent } = control(live);
      const edit = edits.begin()!;
      edit.input(5);
      edits.commit();
      edit.input(6);
      edit.commit(7);
      expect([sent, edits.active]).toEqual([want, false]);
    }
  });

  it('sends nothing for an edit with no input, or with none open', () => {
    const { edits, sent } = control();
    edits.commit();
    edits.begin();
    edits.commit();
    expect([sent, edits.active]).toEqual([[], false]);
  });

  it('cancels where the control now refuses edits', () => {
    const { edits, sent, refuse } = control();
    edits.begin()!.input(5);
    refuse();
    edits.commit();
    expect(sent).toEqual(['input 5', 'input 1', 'cancel']);
  });
});
