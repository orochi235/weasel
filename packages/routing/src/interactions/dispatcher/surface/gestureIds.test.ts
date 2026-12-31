import { describe, expect, it } from 'vitest';
import { gestureIdFor, keyHeldGestureId } from './gestureIds';

const MODS = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('a held key gesture id', () => {
  it('keys by the physical code where the event reports one', () => {
    expect(gestureIdFor({ kind: 'keyHeld', key: 'Shift', code: 'ShiftLeft', phase: 'down', ...MODS })).toBe('key-held-ShiftLeft');
  });

  it('keys by the key when the code is empty, as a synthesized keyboard event reports it', () => {
    const a = gestureIdFor({ kind: 'keyHeld', key: 'a', code: '', phase: 'down', ...MODS });
    const b = gestureIdFor({ kind: 'keyHeld', key: 'b', code: '', phase: 'down', ...MODS });
    expect(a).toBe('key-held-a');
    expect(b).not.toBe(a);
    expect(keyHeldGestureId('a', '')).toBe('key-held-a');
  });
});
