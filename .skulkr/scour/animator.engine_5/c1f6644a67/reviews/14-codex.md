# animator.engine_5 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed rewinds, roster and schedule, spring voices, animation table, target reads, timers, tween ticks, and voice clocks. One finding from static inspection.

### Low — A rewind can expose a non-unit quaternion to a frame callback

`packages/animator/src/engine/rewinds.ts:50` restores a voice's starting offset by adding every component to the lane columns. Rotation lanes normally combine quaternion blocks by multiplication. Adding a rotation to the identity quaternion can produce a non-unit quaternion even when the original rotation was valid. The codec restores these offsets before ticking the animation roster, so an earlier callback that reads the rewinding target on the same frame can see the invalid rotation before the rewind is finalized.
