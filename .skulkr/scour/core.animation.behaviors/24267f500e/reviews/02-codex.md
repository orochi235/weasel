# Weasel single-pass review of core.animation

> Dealt by skulkr from a review of `core.animation`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 28 files in the pinned `core.animation` area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Drag momentum, pose animation and reflow, rig bindings, and lifecycle wrappers | 1 |

## D1. A set-pose-only adapter drops a flick on its first coast frame

- Where `packages/core/src/animation/behaviors/coastByWrite.ts:51` (`coastByWrite`)
- Severity medium
- Scenario A custom adapter implements `setPose` and offers neither pose targets nor `previewPoses`. When a fast drag leaves a release pose different from the stored pose, the coast snapshots the stored pose and then writes the release pose through `setPose`. On the first tick it mistakes that write for an outside edit and drops the node from the coast. The node should continue from the release pose using the sampled velocity.
- Evidence Static trace through the release write at lines 51–54 and the ownership check at lines 60–67. This code also appears in the newer granular snapshot. No runtime probe.

Stopped after the requested single pass.
