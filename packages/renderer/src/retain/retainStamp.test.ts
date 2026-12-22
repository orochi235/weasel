import { describe, expect, it } from 'vitest';
import { getMarker, registerMarker } from '@weasel-js/stroke';
import { compositeProgramId } from '../effects/composite';
import { _resetProgramRegistryForTests, programSourceRegistry } from '../shaders/registerProgram';
import { sameStamp } from './retainedKey';
import { retainStampFor } from './retainStamp';

describe('retainStampFor', () => {
  it('moves when a marker is overridden, so retained marker heads redraw', () => {
    const before = retainStampFor([]);
    const dispose = registerMarker({ ...getMarker('arrow')!, id: 'arrow' });
    try {
      expect(sameStamp(before, retainStampFor([]))).toBe(false);
    } finally {
      dispose();
    }
  });

  it('stays put when the frame it opens asks for the composite program first', () => {
    _resetProgramRegistryForTests();
    const before = retainStampFor([]);
    compositeProgramId();
    expect(sameStamp(before, retainStampFor([]))).toBe(true);
  });

  it('moves when a shader source is registered', () => {
    const before = retainStampFor([]);
    const release = programSourceRegistry.register('stamp-test', { glsl: { frag: 'void main() {}' } });
    try {
      expect(sameStamp(before, retainStampFor([]))).toBe(false);
    } finally {
      release();
    }
  });
});
