import { expect, it } from 'vitest';
import { assertGlyphsCovered } from './figureGlyphs';

const latin1 = (cp: number) => cp <= 0xff;
const svgOf = (label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg"><text><tspan>${label}</tspan></text></svg>`;

it('names a label character the embedded face has no glyph for', () => {
  expect(() => assertGlyphsCovered(svgOf('Save 保存'), latin1)).toThrow('保 (U+4FDD)');
});

it('passes text the face covers, line breaks and spaces included', () => {
  expect(() => assertGlyphsCovered(svgOf('Café\n  déjà vu'), latin1)).not.toThrow();
});
