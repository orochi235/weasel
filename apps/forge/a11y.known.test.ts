import { describe, expect, it } from 'vitest';
import { excused, stale, unsweptProblem } from './a11y.known';

describe('excused', () => {
  const known = { 'color-contrast': 'every story', 'aria-input-field-name': { why: 'one story', stories: ['WithOutput'] } };

  it('sets a rule aside in every story of the file when its entry is a reason alone', () => {
    expect(excused(known, 'color-contrast', 'Stacked')).toBe(true);
  });

  it('sets a rule aside only in the stories its entry names', () => {
    expect(excused(known, 'aria-input-field-name', 'WithOutput')).toBe(true);
    expect(excused(known, 'aria-input-field-name', 'Stacked')).toBe(false);
  });

  it('sets aside no rule the file has no entry for', () => {
    expect(excused(known, 'label', 'WithOutput')).toBe(false);
    expect(excused(known, 'toString', 'WithOutput')).toBe(false);
  });
});

describe('stale', () => {
  const known = { 'color-contrast': 'every story', label: { why: 'two stories', stories: ['One', 'Two'] } };

  it('lists each story an entry names that no longer breaks its rule, though another still does', () => {
    expect(stale(known, new Map([['color-contrast', new Set(['Any'])], ['label', new Set(['One'])]]))).toEqual(['label (Two)']);
  });

  it('lists a rule set aside for the whole file only once no story breaks it', () => {
    expect(stale(known, new Map([['label', new Set(['One', 'Two'])]]))).toEqual(['color-contrast']);
  });
});

describe('unsweptProblem', () => {
  const entry = { stories: ['Frames'], why: 'faults here', phase: 'render', fault: 'no timeline' } as const;
  const story = { isolate: null };
  const faults = (message: string) => () => Promise.reject(new Error(message));

  it('finds none while the story faults as recorded', async () => {
    expect(await unsweptProblem(entry, story, faults('render fault: no timeline here'))).toBeNull();
  });

  it('finds a story that renders, and one that faults another way', async () => {
    expect(await unsweptProblem(entry, story, async () => {})).toMatch(/it renders/);
    expect(await unsweptProblem(entry, story, faults('render fault: undefined'))).toMatch(/another way.*undefined/);
  });

  it('finds a story that now renders and faults with the same text in another step', async () => {
    expect(await unsweptProblem(entry, story, faults('play fault: no timeline here'))).toMatch(/another way.*play fault/);
    expect(await unsweptProblem(entry, story, faults('no timeline here'))).toMatch(/another way/);
  });

  it('finds an entry for a story the file lacks or the sweep skips', async () => {
    expect(await unsweptProblem(entry, undefined, faults('no timeline'))).toMatch(/no such story/);
    expect(await unsweptProblem(entry, { isolate: 'needs a window' }, faults('no timeline'))).toMatch(/isolated/);
  });
});
