# Weasel core.animation_1 — second single-pass scan

Snapshot: ed4dd0ac160240077f6f106bcdecda0cf0a67d38. All listed source was read from Git at this commit. The scan prioritized ownership handoffs and cleanup. Prior findings were kept out of the review.

| Pass | Focus | Findings | Cumulative | Zero streak |
| --- | --- | ---: | ---: | ---: |
| 1 | Ownership handoffs and cleanup | 2 | 2 | 0 |

## D1. A direct-write coast mistakes its release write for an outside edit
- where: packages/core/src/animation/behaviors/coastByWrite.ts:28 (coastByWrite)
- scenario: A drag adapter without pose targets or preview support reports a stored pose different from the release pose. The coast records the stored pose at line 30 and writes the release pose through setPose at lines 19–21 and 51–54. At the first decay tick, stillOurs compares the pre-write snapshot against the new stored pose and drops the node at lines 64–67. The node should coast from its release pose.
- evidence: source trace
- severity: medium

## D2. Data target cache keeps inactive targets for deleted nodes
- where: packages/core/src/animation/dataTarget.ts:89 (sceneDataTarget)
- scenario: In a long-lived scene, animate an opacity field to rest, delete its node, and repeat with new node IDs. The target cache clears only on a later lookup for the deleted ID or when a shown field rests after deletion. Deletion after rest leaves the cached target, lens, and last value in the scene's table. Entries for deleted nodes should be released.
- evidence: source trace
- severity: low

## Files read

packages/core/src/animation/behaviors/coast.ts
packages/core/src/animation/behaviors/coastByWrite.ts
packages/core/src/animation/behaviors/coastOnTargets.ts
packages/core/src/animation/behaviors/momentum.ts
packages/core/src/animation/clipTargets.ts
packages/core/src/animation/dataTarget.ts
packages/core/src/animation/departures.ts
packages/core/src/animation/index.ts
packages/core/src/animation/motionMs.ts
packages/core/src/animation/pathMotion.ts

Stop reason: requested single pass.
<!-- done: 2 findings, files read: 10 -->
