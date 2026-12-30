import { describe, it, expect } from 'vitest';
import { describeSelection } from './selectionSummary';

describe('describeSelection', () => {
  it('says nothing without a selection context', () => {
    expect(describeSelection(null)).toBeNull();
  });

  it('says so when nothing is selected', () => {
    expect(describeSelection({ selection: [] })).toBe('No selection');
  });

  it('names the kind when every selected node shares one, plural past one', () => {
    expect(describeSelection({ selection: ['a'], kinds: ['rect'] })).toBe('1 rect selected');
    expect(describeSelection({ selection: ['a', 'b', 'c'], kinds: ['rect', 'rect', 'rect'] })).toBe('3 rects selected');
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['box', 'box'] })).toBe('2 boxes selected');
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['entry', 'entry'] })).toBe('2 entries selected');
  });

  it('gives an irregular kind its plural, keeping a compound label\'s leading words and the case of its last', () => {
    const two = (kind: string) => describeSelection({ selection: ['a', 'b'], kinds: [kind, kind] });
    expect(two('person')).toBe('2 people selected');
    expect(two('axis')).toBe('2 axes selected');
    expect(two('child')).toBe('2 children selected');
    expect(two('leaf')).toBe('2 leaves selected');
    expect(two('vertex')).toBe('2 vertices selected');
    expect(two('series')).toBe('2 series selected');
    expect(two('text box')).toBe('2 text boxes selected');
    expect(two('Team Person')).toBe('2 Team People selected');
  });

  it('gives every common kind noun its plural, where no ending rule does', () => {
    const table: readonly (readonly [string, string])[] = [
      ['quiz', 'quizzes'], ['whiz', 'whizzes'], ['fez', 'fezzes'], ['topaz', 'topazes'], ['waltz', 'waltzes'],
      ['loaf', 'loaves'], ['scarf', 'scarves'], ['hoof', 'hooves'], ['roof', 'roofs'], ['chief', 'chiefs'],
      ['bus', 'buses'], ['gas', 'gases'], ['status', 'statuses'], ['lens', 'lenses'], ['genus', 'genera'],
      ['axis', 'axes'], ['basis', 'bases'], ['analysis', 'analyses'], ['iris', 'irises'], ['metropolis', 'metropolises'],
      ['chassis', 'chassis'], ['epoch', 'epochs'], ['stomach', 'stomachs'], ['church', 'churches'], ['key', 'keys'],
    ];
    const two = (kind: string) => describeSelection({ selection: ['a', 'b'], kinds: [kind, kind] });
    expect(table.map(([one]) => two(one))).toEqual(table.map(([, many]) => `2 ${many} selected`));
  });

  it('falls back to objects when the kinds differ, one is missing or empty, or none were published', () => {
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['rect', 'text'] })).toBe('2 objects selected');
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['rect', undefined] })).toBe('2 objects selected');
    expect(describeSelection({ selection: ['a', 'b'] })).toBe('2 objects selected');
    expect(describeSelection({ selection: ['a'] })).toBe('1 object selected');
    expect(describeSelection({ selection: ['a', 'b', 'c'], kinds: ['', '', ''] })).toBe('3 objects selected');
  });

  it('reads a kind label without its surrounding space', () => {
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['Text box ', 'Text box'] })).toBe('2 Text boxes selected');
    expect(describeSelection({ selection: ['a'], kinds: [' rect '] })).toBe('1 rect selected');
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['  ', '  '] })).toBe('2 objects selected');
  });

  it('falls back to objects when the kinds do not line up with the selection', () => {
    expect(describeSelection({ selection: ['a', 'b'], kinds: ['rect'] })).toBe('2 objects selected');
  });
});

it('keeps the capitalization of irregular nouns and the suffix of an initialism', () => {
  const two = (kind: string) => describeSelection({ selection: ['a', 'b'], kinds: [kind, kind] });
  expect(two('VERTEX')).toBe('2 VERTICES selected');
  expect(two('Vertex')).toBe('2 Vertices selected');
  expect(two('vertex')).toBe('2 vertices selected');
  expect(two('CONTROL VERTEX')).toBe('2 CONTROL VERTICES selected');
  expect(two('SVG')).toBe('2 SVGs selected');
});
