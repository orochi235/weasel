import { describe, expect, it } from 'vitest';
import { codesTyping, keysTypedBy } from './codeKeys';

describe('keysTypedBy', () => {
  it('gives a digit key each character a US or an AZERTY keyboard puts there, by Shift state', () => {
    expect(keysTypedBy('Digit1')).toEqual([
      { key: '1', shift: false }, { key: '!', shift: true }, { key: '&', shift: false }, { key: '1', shift: true },
    ]);
  });

  it('gives a named, modifier, numpad, or space key the key it sends, in either Shift state', () => {
    expect(keysTypedBy('Enter')).toEqual([{ key: 'Enter' }]);
    expect(keysTypedBy('ShiftLeft')).toEqual([{ key: 'Shift' }]);
    expect(keysTypedBy('NumpadMultiply')).toEqual([{ key: '*' }]);
    expect(keysTypedBy('Space')).toEqual([{ key: ' ' }]);
    expect(keysTypedBy('KeyQ')).toEqual([{ key: 'q' }]);
  });

  it('includes navigation names for numpad keys with Num Lock off', () => {
    expect(keysTypedBy('Numpad1')).toEqual([{ key: '1' }, { key: 'End' }]);
    expect(keysTypedBy('NumpadDecimal')).toEqual([{ key: '.' }, { key: 'Delete' }]);
    expect(codesTyping('End')).toContainEqual({ code: 'Numpad1' });
  });

  it('gives nothing for a key it has no data for', () => {
    expect(keysTypedBy('IntlRo')).toEqual([]);
  });
});

describe('codesTyping', () => {
  it('inverts keysTypedBy, in any case', () => {
    expect(codesTyping('&')).toEqual(expect.arrayContaining([{ code: 'Digit7', shift: true }, { code: 'Digit1', shift: false }]));
    expect(codesTyping('&')).toHaveLength(2);
    expect(codesTyping('escape')).toEqual([{ code: 'Escape' }]);
    expect(codesTyping('A')).toEqual([{ code: 'KeyA' }]);
  });
});
