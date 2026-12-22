import { registerPaintDrawKind } from '../paintKinds';
import { VERT_SRC } from '../shaders/pathFill';
import { OWN_DRAW_WGSL } from '../gpu/webgpu/wgsl/ownDrawPaint';
import type { DrawCommand } from '../DrawCommand';

/** A registered paint kind, which no run can carry, so it draws for itself. Tests
 *  that need to break a run use it: every built-in paint kind batches now. */
export const OWN_DRAW_KIND = 'test/own-draw';
export const OWN_DRAW_PROGRAM = 'test/own-draw';

const TRANSPARENT_FRAGMENT = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;
void main() {
  outColor = vec4(0.0);
}
`;

/** Register a run-breaking paint that always draws transparent. Returns its disposer. */
export function registerOwnDrawPaint(): () => void {
  return registerPaintDrawKind({
    id: OWN_DRAW_KIND,
    programs: { [OWN_DRAW_PROGRAM]: { glsl: { vert: VERT_SRC, frag: TRANSPARENT_FRAGMENT }, wgsl: { frag: OWN_DRAW_WGSL } } },
    bind: () => ({ program: OWN_DRAW_PROGRAM }),
  });
}

/** A `size`-square rect at (`x`, `y`) filled by {@link OWN_DRAW_KIND}. */
export const ownDrawRect = (x: number, y = 0, size = 10): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y, width: size, height: size },
  fill: { paint: { kind: OWN_DRAW_KIND } },
} as unknown as DrawCommand);
