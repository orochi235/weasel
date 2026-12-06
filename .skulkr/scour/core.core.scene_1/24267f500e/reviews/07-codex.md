# core.core.scene.part1_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: scene arrival and edit passes, frame composition, dependency records, and derived geometry.

## Findings

1. **A derivation can miss children that become available through its dependency lookup.** The dependency wrapper returns early when a derivation reads `children` and the lookup answers undefined (`packages/core/src/core/scene/depMemo.ts:77`). The memo then represents that read the same way it represents a field that was never read, and skips the children comparison on a cache hit (`:157`). When a lookup subsequently supplies children for the same node and the other recorded inputs still match, the derived result can keep using the earlier absence.
