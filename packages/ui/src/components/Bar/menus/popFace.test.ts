import { expect, it } from 'vitest';
import { popAttrs } from './popFace';

it('marks a button as having a glyph only where its icon draws something', () => {
  for (const nothing of [null, undefined, false, true, '', []]) expect(popAttrs(nothing, 'vertical')['data-icon']).toBeUndefined();
  expect(popAttrs('★', 'vertical')['data-icon']).toBe('');
});
