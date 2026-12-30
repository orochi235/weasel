import { expect, it, vi } from 'vitest';
import { createLayerSampler } from '@weasel-js/core';
import { createLoupeColors } from './loupeColors';

vi.mock('@weasel-js/core', () => ({
  createLayerSampler: vi.fn(() => ({ dispose: vi.fn() })),
}));

it('samples the lens with the canvas renderer defaults', () => {
  createLoupeColors({ pixel: () => null, exactAt: () => null }).dispose();
  expect(createLayerSampler).toHaveBeenCalledWith({
    imageMinification: 'auto',
    flattenTolerance: { px: 0.5 },
    shaders: undefined,
  });
});
