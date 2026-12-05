# animator.engine_5 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: rewind handling, animation roster and scheduling, timers, tween lifecycle, and voice clocks.

## Findings

1. **Restoring a rewound rotation can change its composition order.** When the mix removes a voice at its start, the rewind pass restores the voice's first rotation by multiplying it after the rotations the mix already produced (`packages/animator/src/engine/rewinds.ts:46`). If that voice originally composed before another rotation that is still running on the same target, restoring it after that rotation changes the result for rotations about different axes. The orientation can jump at the rewind boundary.
