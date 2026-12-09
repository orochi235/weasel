# Weasel single-pass review of core.core.geometry

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`. Scope is the 12 files assigned to this Skulkr area.

| Pass | Focus | Distinct findings |
| --- | --- | ---: |
| 1 | Pose transforms, resize geometry, bounds, and selection regions | 1 |

## D1. Collapsing a group's width can leave a sheared leaf extending sideways

- Where `packages/core/src/core/geometry/poseDescriptor.ts:254` (`remapRotatedLeaf`)
- Severity low
- Scenario Resize a group to zero width while keeping its height, with an unrotated leaf whose transform shears y into x. Applying the group resize to the leaf's corners would put them all on the same vertical line. The helper instead preserves the old shear. The leaf's width becomes zero but its remaining vertical extent still produces horizontal displacement, so its reported geometry can extend sideways.
- Evidence Static affine calculation with a leaf transform of `[1, 0, 1, 1]`. The collapsed-axis branch returns the original transform after writing the resized box. No runtime probe.

Stopped after the requested single pass.
