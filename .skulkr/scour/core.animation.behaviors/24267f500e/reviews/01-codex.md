# Weasel single-pass review of core.animation_1

Snapshot `4df71516b1dc0a35b03c6d8a8f3e93b53cb25687`. Skulkr scour area `core.animation_1`, 10 files under `packages/core/src/animation`.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Momentum ownership and handoff, clip and data targets, departure cleanup, and path placement | 1 |

## D1. Set-pose-only adapters drop a flick on its first coast frame

- Where `packages/core/src/animation/behaviors/coastByWrite.ts:51` (`coastByWrite`)
- Severity medium
- Scenario A custom adapter implements `setPose` but offers neither pose targets nor `previewPoses`. Its stored pose differs from the release pose when a fast drag ends. The coast snapshots the stored pose, then writes the release pose through `setPose`. On its first tick the ownership check treats the coast's own write as an external edit and removes the node. The node should continue moving from the release pose with the sampled velocity.
- Evidence Static trace through the release write at lines 51–54 and the ownership check at lines 60–67. No runtime probe.

Stopped after the requested single pass.
