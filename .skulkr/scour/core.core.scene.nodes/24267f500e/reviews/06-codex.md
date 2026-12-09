# Weasel single-pass review of core.core.scene.part2_1

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 13 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Node memoization, selection gates, scene node storage, and nested picking | 1 |

## D1. Nested picking can return a container marked unpickable

- Where `packages/core/src/core/scene/nestedHit.ts:80` (`pickOutermost`)
- Severity low
- Scenario Put a pickable leaf in a container whose node declares `pickable: false`, then click the leaf using the exported nested hit tester. The helper skips unpickable nodes during the leaf scan, but the ancestor selection can still return the unpickable container. Alt-click traversal can also stop on such an ancestor.
- Evidence Static trace. The flag is checked before the leaf hit and is never checked when the ancestor chain is used to choose the final ID. No runtime probe.

Stopped after the requested single pass.
