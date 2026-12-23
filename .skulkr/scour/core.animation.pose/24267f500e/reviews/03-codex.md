# core.animation_2

**SHA** `ed4dd0ac160240077f6f106bcdecda0cf0a67d38`  
**Lens** Consistency across retries and ordinary state transitions

| Pass | New findings | Cumulative findings |
| --- | ---: | ---: |
| 1 | 6 | 6 |

## CA2-01 — Another scene’s glide suppresses a canceled glide’s retry

- **Location** `packages/core/src/animation/reflow.ts:154`
- **Behavior** With two scenes sharing an animator and a node ID, canceling one scene’s lerp-only glide and retrying the same destination can leave that node frozen at an intermediate pose.
- **Evidence** `reflowGlide.ts:74–77` gives each fallback glide its own handle and allows animations with the same key to coexist. `onCourse` checks whether *any* animation under `reflow:<id>` is active for a fallback glide. The retry at `reflow.ts:199` therefore returns early while the other scene’s glide is running.
- **Severity** Medium.

## CA2-02 — Loading a snapshot leaves stale reflow state behind

- **Location** `packages/core/src/animation/reflow.ts:199`
- **Behavior** After loading a snapshot that reuses a node ID, asking the same reflow controller for a previously reached slot can leave the replacement node at its loaded pose. Retargeting to a different slot can instead start it from the old node’s pose.
- **Evidence** `scene.ts:223–235` clears the overrides and reconstructs the document with pose reports suppressed. The reflow controller keeps its `glides` map. A same-slot request returns before `claim` checks whether the entry is installed. A different-slot request reuses the cached entry, and `run` takes its starting pose from that entry at `reflow.ts:129`.
- **Severity** Medium.

## CA2-03 — A skipped pose write leaves an older transition in control

- **Location** `packages/core/src/animation/poseTransition.ts:71`
- **Behavior** If a node is gliding when an action commits a new pose, the old glide can keep showing motion toward the previous destination and then snap to the action’s result.
- **Evidence** The default predicate excludes `'ops'` writes. A filtered write returns to the loop before the binding checks whether its own transition holds the node. Reflow keeps traveling to its captured slot and clears the override on completion, so the newer document pose can remain hidden until then.
- **Severity** Medium.

## CA2-04 — Undo recomputes a curved tween from different endpoints

- **Location** `packages/core/src/animation/rewind.ts:81`
- **Behavior** A tween using a curved `geometry.lerp` can take a different route on undo, even when its visual and document start poses are identical.
- **Evidence** The reverse leg rescales the easing but passes the same interpolator the current pose and the undo destination as endpoints. The animator evaluates the interpolator on that new pair. For example, a lerp that adds a perpendicular arc between its endpoints constructs a new arc from the turnaround point instead of sampling the original arc backward.
- **Severity** Medium.

## CA2-05 — Undo and redo reset a rewinding move’s playback speed

- **Location** `packages/core/src/animation/rewind.ts:95`
- **Behavior** A move slowed through its animation handle returns to normal speed when undo or redo reverses it.
- **Evidence** The wrapper applies `setTimeScale` to the current handle only. A tween reversal stops that leg and creates a new one, and the spring reversal likewise starts a new handle at `rewind.ts:115`. Neither path carries the previous leg’s rate forward. The animator initializes each new animation’s rate to `1` at `table.ts:227`.
- **Severity** Low.

## CA2-06 — A rejected tween can still move the node and record history

- **Location** `packages/core/src/animation/poseHelpers.ts:113`
- **Behavior** If a target-backed tween rejects its easing, the call can throw after the node has moved to the destination and an undo entry has been recorded. Retrying with a valid easing then starts from that already-written destination by default.
- **Evidence** `checkTargetTween` checks duration and axes only. `tweenPose` applies the transform op before either tween path resolves easing. `rewind.ts:59` resolves it for rewinding tweens, and `offsetTween.ts` resolves it for ordinary target-backed tweens. The easing resolver throws on an unknown name, and `tweenPose` has no rollback for the op.
- **Severity** Medium.

## Files read

- `packages/core/src/animation/poseHelpers.ts`
- `packages/core/src/animation/poseTarget.ts`
- `packages/core/src/animation/reflowGlide.ts`
- `packages/core/src/animation/reflow.ts`
- `packages/core/src/animation/poseTransition.ts`
- `packages/core/src/animation/rewind.ts`

<!-- done: 6 findings, files read: 6 -->
