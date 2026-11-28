import { describe, it, expect } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { seedMeshPatch } from '@weasel-js/renderer/mesh';
import { meshGradientKind } from './meshKind';

const asPaint = (value: unknown): Paint => value as Paint;

describe('the mesh kind', () => {
  it('reads its color from the first patch it draws, skipping an invalid one', () => {
    const valid = seedMeshPatch('#00ff00ff').patches[0];
    const invalid = { points: valid.points.slice(0, 8), colors: ['#ff0000ff', '#ff0000ff', '#ff0000ff', '#ff0000ff'] };
    const mesh = asPaint({ kind: 'mesh-gradient', patches: [invalid, valid], units: 'bounds' });
    expect(meshGradientKind.colorOf(mesh)).toBe('#00ff00ff');
  });

});
