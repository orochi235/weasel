import { defaultOpenFill, setDefaultOpenFill } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { getMarker, registerMarker } from '@weasel-js/stroke';
import { compositeProgramId } from '../effects/composite';
import { registerPaintDrawKindLoader } from '../paintKinds';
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

  it('moves when a paint kind loader is declared, and when it is disposed', () => {
    const before = retainStampFor([]);
    const dispose = registerPaintDrawKindLoader('stamp-test', () => new Promise(() => {}));
    const declared = retainStampFor([]);
    expect(sameStamp(before, declared)).toBe(false);
    dispose();
    expect(sameStamp(declared, retainStampFor([]))).toBe(false);
  });

  it('moves when the default open-fill rule does', () => {
    const rule = defaultOpenFill();
    const before = retainStampFor([]);
    setDefaultOpenFill(rule === 'none' ? 'close' : 'none');
    try {
      expect(sameStamp(before, retainStampFor([]))).toBe(false);
    } finally {
      setDefaultOpenFill(rule);
    }
  });
});
