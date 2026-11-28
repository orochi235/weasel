import { describe, it, expect, afterEach } from 'vitest';
import type { Paint } from '@weasel-js/paint';
import { seedMeshPatch } from '@weasel-js/renderer/mesh';
import { meshGradientKind } from './meshKind';
import { registerPaintKind, withPaintKind } from './paintKinds';
import { _resetPaintKindsForTests } from './test-seams';

afterEach(() => _resetPaintKindsForTests());

const asPaint = (value: unknown): Paint => value as Paint;

describe('the mesh kind', () => {
  it('reads its color from the first patch it draws, skipping an invalid one', () => {
    const valid = seedMeshPatch('#00ff00ff').patches[0];
    const invalid = { points: valid.points.slice(0, 8), colors: ['#ff0000ff', '#ff0000ff', '#ff0000ff', '#ff0000ff'] };
    const mesh = asPaint({ kind: 'mesh-gradient', patches: [invalid, valid], units: 'bounds' });
    expect(meshGradientKind.colorOf(mesh)).toBe('#00ff00ff');
  });

  it('converts a mesh with no patch list as an empty one', () => {
    registerPaintKind(meshGradientKind);
    const converted = withPaintKind(asPaint({ kind: 'mesh-gradient' }), 'linear-gradient');
    expect(converted).toMatchObject({ kind: 'linear-gradient', stops: [] });
  });

  it('builds from a gradient with no stop list', () => {
    registerPaintKind(meshGradientKind);
    const converted = withPaintKind(asPaint({ kind: 'linear-gradient' }), 'mesh-gradient');
    expect(converted).toMatchObject({ kind: 'mesh-gradient' });
  });
});
