import { describe, expect, it } from 'vitest';
import { GESTURE_DESCRIPTORS } from '@weasel-js/gestures';
import { TOKEN_SETS } from './badgeTokens';

const valuesOf = (id: string) => TOKEN_SETS.find((t) => t.id === id)!.entries.map((e) => e.value);

describe('TOKEN_SETS', () => {
  it('lists every gesture the grammar recognizes', () => {
    expect(valuesOf('gesture')).toEqual(GESTURE_DESCRIPTORS.map((d) => d.name));
  });
});
