import { describe, expect, it } from 'vitest';
import { plainReason } from './reasons';

describe('plainReason', () => {
  it('says a known axe reason in plain words', () => {
    expect(plainReason({ key: 'bgOverlap', message: "Element's background color could not be determined because it is overlapped by another element" })).toBe(
      "axe couldn't tell the background: another element lies on top of this one.",
    );
    expect(plainReason({ key: 'pseudoContent' })).toMatch(/::before or ::after/);
  });

  it('names graphics that can prevent a background check', () => {
    expect(plainReason({ key: 'imgNode' })).toMatch(/SVG/);
  });

  it('includes nearly identical colors in an effectively 1:1 ratio', () => {
    expect(plainReason({ key: 'equalRatio' })).toMatch(/nearly/);
  });

  it('includes stroked text among the cases where the colors are unclear', () => {
    expect(plainReason({ key: 'blended' })).toMatch(/stroke/);
  });

  it('falls back to axe’s own sentence for a reason it has no words for', () => {
    expect(plainReason({ key: 'colorParse', message: 'Could not parse color string wat(1)' })).toBe('Could not parse color string wat(1)');
    expect(plainReason({ message: 'Unable to determine contrast ratio' })).toBe('Unable to determine contrast ratio');
  });

  it('says axe skipped a nonBmp node without claiming it holds no letters', () => {
    const said = plainReason({ key: 'nonBmp' });
    expect(said).toMatch(/^axe didn't check the contrast/);
    expect(said).toMatch(/some may be letters/);
    expect(said).not.toMatch(/not text/);
  });

  it('has nothing to say without a reason', () => {
    expect(plainReason(undefined)).toBeNull();
    expect(plainReason({ key: 'neverHeardOfIt' })).toBeNull();
  });

  it('reads a reason named for an Object member as one it has no words for', () => {
    expect(plainReason({ key: 'toString', message: 'axe says so' })).toBe('axe says so');
    expect(plainReason({ key: 'constructor' })).toBeNull();
  });
});
