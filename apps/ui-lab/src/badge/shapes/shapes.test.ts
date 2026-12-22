import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { changedShapeParams, shapeParamsSnippet, shapesConfig } from './shapesConfig';

describe('shape params', () => {
  it('reports nothing while every shape sits at its defaults', () => {
    const { params } = shapesConfig.defaults();
    expect(changedShapeParams(params)).toEqual({});
    expect(shapeParamsSnippet(params)).toBe('// (no changes from defaults)');
  });

  it('lists only the params that moved, in shape order', () => {
    const { params } = shapesConfig.defaults();
    const moved = { ...params, ribbon: { ...params.ribbon, left: 'flat' }, square: { ...params.square, erosion: 0.5 } };
    expect(changedShapeParams(moved)).toEqual({ square: { erosion: 0.5 }, ribbon: { left: 'flat' } });
    expect(shapeParamsSnippet(moved)).toBe([
      "// New defaults for the renderer, in each shape's DEFAULTS in packages/ui/src/components/Badge/shapes/:",
      '// Square.tsx',
      'erosion: 0.5,',
      '// Ribbon.tsx',
      'left: "flat",',
      '',
      "// The same defaults for the lab, in each shape's fields in SHAPE_PARAMS in apps/ui-lab/src/badge/shapeParams.ts:",
      '// square',
      'erosion: num(0.5, 0, 1, 0.02),',
      '// ribbon',
      'left: f.enum("flat", ["inward","outward","flat"]),',
    ].join('\n'));
  });

  it('writes each lab field as SHAPE_PARAMS declares it, so its line pastes over the old one', () => {
    const { params } = shapesConfig.defaults();
    const lab = (shape: keyof typeof params, key: string) =>
      shapeParamsSnippet({ ...params, [shape]: { ...params[shape], [key]: 0.4 } }).split('\n').at(-1);
    expect(lab('square', 'erosion')).toBe('erosion: num(0.4, 0, 1, 0.02),');
    expect(lab('plaque', 'sheenIntensity')).toBe('sheenIntensity: num(0.4, 0, 0.5, 0.02),');
  });

  it("names a file that holds each changed shape's DEFAULTS", () => {
    const { params } = shapesConfig.defaults();
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..');
    for (const shape of Object.keys(params)) {
      const moved = { ...params, [shape]: { ...params[shape as keyof typeof params], probe: 1 } };
      const file = /^\/\/ (\w+\.tsx)$/m.exec(shapeParamsSnippet(moved))![1]!;
      const source = readFileSync(resolve(root, 'packages/ui/src/components/Badge/shapes', file), 'utf8');
      expect(source).toMatch(/\bconst DEFAULTS\b/);
    }
  });
});
