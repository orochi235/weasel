/**
 * Logarithmic depth: what a camera with `depth: 'log'` writes, and what a host
 * renderer drawing beside the line pass writes to match it.
 *
 * Standard depth spends its precision next to the near plane, so a near/far
 * ratio past about 1e4 leaves far surfaces sharing a depth value. Log depth
 * spreads it by distance instead: below the knee a step is a fixed length,
 * beyond it a fixed share of the distance. The fragment writes it; the vertex
 * shader and the projection are unchanged, so clipping at the near and far
 * planes stays exact.
 */

/** A camera's log depth: the knee, and the far plane every depth is measured against. */
export interface LogDepth {
  /** The distance where steps turn from a fixed length to a fixed share of the distance. */
  knee: number;
  far: number;
}

/**
 * The depth, 0 at the eye to 1 at the far plane, that log depth writes at view distance `w`:
 * `log(1 + w / knee) / log(1 + far / knee)`, taken through `log1p` so neither a knee far past the far plane nor a
 * distance far inside the knee is lost to rounding.
 */
export function logDepthAt(w: number, depth: LogDepth): number {
  const { knee, far } = depth;
  return Math.log1p(w / knee) / Math.log1p(far / knee);
}

/** The `vec3` that {@link LOG_DEPTH_GLSL}'s `weaselLogDepth` takes, as a uniform. */
export function logDepthUniform(depth: LogDepth): [number, number, number] {
  const { knee, far } = depth;
  return [1 / knee, 1 / Math.log1p(far / knee), 0];
}

/**
 * GLSL ES 3.00, for a host's fragment shader: `weaselLogDepth(p)` is
 * {@link logDepthAt} for the fragment, with `p` from {@link logDepthUniform}.
 * Write it to `gl_FragDepth` under `precision highp float`. GLSL has no
 * `log1p`, and `1.0 + x` drops a small `x` in float32, so a distance under a
 * hundredth of the knee takes the series instead.
 */
export const LOG_DEPTH_GLSL = `
float weaselLogDepth(vec3 p) {
  float x = p.x / gl_FragCoord.w;
  float l = x < 0.01 ? x * (1.0 - x * (0.5 - x * (1.0 / 3.0 - x * 0.25))) : log(1.0 + x);
  return l * p.y;
}
`;
