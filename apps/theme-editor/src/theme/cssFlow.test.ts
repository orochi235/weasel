import { describe, expect, it } from 'vitest';
import { physicalLonghand, type Flow } from './cssFlow';

const flow = (writingMode: string, direction = 'ltr'): Flow => ({ writingMode, direction });

describe('physicalLonghand', () => {
  it('maps sizes by whether the mode is vertical', () => {
    expect(physicalLonghand('inline-size', flow('horizontal-tb'))).toBe('width');
    expect(physicalLonghand('max-block-size', flow('horizontal-tb'))).toBe('max-height');
    expect(physicalLonghand('inline-size', flow('vertical-rl'))).toBe('height');
    expect(physicalLonghand('min-block-size', flow('vertical-lr'))).toBe('min-width');
  });

  it('maps sides by mode and direction', () => {
    expect(physicalLonghand('padding-inline-start', flow('horizontal-tb'))).toBe('padding-left');
    expect(physicalLonghand('padding-inline-start', flow('horizontal-tb', 'rtl'))).toBe('padding-right');
    expect(physicalLonghand('margin-block-start', flow('vertical-rl'))).toBe('margin-right');
    expect(physicalLonghand('margin-block-start', flow('vertical-lr'))).toBe('margin-left');
    expect(physicalLonghand('inset-inline-end', flow('vertical-rl'))).toBe('bottom');
    expect(physicalLonghand('inset-inline-end', flow('vertical-rl', 'rtl'))).toBe('top');
    expect(physicalLonghand('border-inline-start-color', flow('sideways-lr'))).toBe('border-bottom-color');
  });

  it('maps a logical corner to the physical one it names there', () => {
    expect(physicalLonghand('border-start-start-radius', flow('horizontal-tb'))).toBe('border-top-left-radius');
    expect(physicalLonghand('border-start-end-radius', flow('horizontal-tb', 'rtl'))).toBe('border-top-left-radius');
    expect(physicalLonghand('border-end-start-radius', flow('vertical-rl'))).toBe('border-top-left-radius');
  });

  it('maps an axis pair and leaves a physical longhand as it is', () => {
    expect(physicalLonghand('overflow-inline', flow('horizontal-tb'))).toBe('overflow-x');
    expect(physicalLonghand('overflow-inline', flow('vertical-rl'))).toBe('overflow-y');
    expect(physicalLonghand('padding-left', flow('vertical-rl'))).toBe('padding-left');
    expect(physicalLonghand('color', flow('vertical-rl', 'rtl'))).toBe('color');
  });
});
