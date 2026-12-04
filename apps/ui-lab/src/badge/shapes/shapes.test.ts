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
      "// New defaults, for each shape's DEFAULTS in packages/ui/src/components/Badge/shapes/ and its SHAPE_PARAMS field in the lab:",
      '// Square.tsx',
      'erosion: 0.5,',
      '// Ribbon.tsx',
      'left: "flat",',
    ].join('\n'));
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
