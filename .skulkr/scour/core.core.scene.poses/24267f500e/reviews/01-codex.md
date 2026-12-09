# core.core.scene.part2_3 review

Reviewed Weasel `main` at `09bf3ddf16daff28fe8ff832eb682be5658086ad`.

## Pass 1

Reviewed scene override stacking and publication, pose snapshots and feeds, pose write and removal reporting, reconciliation, history recording, registered operations, and render order. One finding from static inspection.

### Medium — Pose feed can miss a node replaced under the same ID

`packages/core/src/core/scene/reconcileSpecs.ts:49` removes and re-adds a node in one untracked edit when its kind changes, even if its pose, data, and layer stay the same. `packages/core/src/core/scene/poseFeed.ts:42` stores those three fields in its snapshot, and both its full walk and touched-ID paths treat any previously seen ID as existing and check only those fields to decide whether to emit a change. With the same pose and data references, the new node can go unreported. A renderer retaining the node delivered by the last feed read can continue drawing the old kind until a later report refreshes it.
