import { describe, it, expect } from 'vitest';
import { nativeSvgKind, nativeSvgSpace } from './svgNative';
import { registerPaintKind } from './paintKinds';
import { asPaint } from './paintKindEntry';

describe('what SVG carries natively', () => {
  it('has a paint server for solids, the two SVG gradients, tiles, and images, and nothing else', () => {
    for (const kind of ['solid', 'linear-gradient', 'radial-gradient', 'hatch', 'crosshatch', 'dots', 'chunks', 'image']) {
      expect(nativeSvgKind(kind)).toBe(true);
    }
    for (const kind of ['conic-gradient', 'mesh-gradient', 'texture', 'noise']) {
      expect(nativeSvgKind(kind)).toBe(false);
    }
  });

  it('is not native for an override of a native kind that writes its own SVG', () => {
    const entry = { label: 'Over', seed: (color: string) => asPaint({ kind: 'solid', color }), colorOf: () => undefined };
    const plain = registerPaintKind({ id: 'radial-gradient', ...entry });
    try {
      expect(nativeSvgKind('radial-gradient')).toBe(true);
    } finally {
      plain();
    }
    const own = registerPaintKind({ id: 'radial-gradient', ...entry, toSvg: (id) => `<g id="${id}"/>` });
    try {
      expect(nativeSvgKind('radial-gradient')).toBe(false);
    } finally {
      own();
    }
    expect(nativeSvgKind('radial-gradient')).toBe(true);
  });

  it('interpolates in sRGB only; a perceptual space is a weasel attribute other renderers ignore', () => {
    expect(nativeSvgSpace(undefined)).toBe(true);
    expect(nativeSvgSpace('rgb')).toBe(true);
    expect(nativeSvgSpace('oklab')).toBe(false);
    expect(nativeSvgSpace('oklch')).toBe(false);
  });
});
