## Scrolled children reuse a stale frame after an in-place pose preview edit
- where: packages/core/src/core/scene/scrollOffsets.ts:88 (memoScroll)
- scenario: Scroll a root container and render it with a mutable pose override, then change that override's position in place and call overrides.commit(). The next fold has the same container pose and offset objects, so memoScroll returns the frame from before the edit and its children stay at their old positions.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/composeFrame.ts
- size: function
- cause: scroll memo ignores pose edit generations
- confidence: sure

## A scrolled view drops a custom adapter's child-frame behavior on every container
- where: packages/core/src/core/scene/scrollOffsets.ts:125 (viewPoseAdapter)
- scenario: Wrap an adapter that supplies a child-frame transform in a scene with scroll support. Even with no offset on a container, the replacement callback returns the world pose directly and the children lose the adapter's transform.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: replacement callback discards existing childFrame
- confidence: sure

## Scroll offsets supplied through getters lose their axis values
- where: packages/core/src/core/scene/scrollOffsets.ts:62 (createScrollOffsets)
- scenario: Pass a vector-like class instance with prototype getters returning x = 10 and y = 0. It satisfies ScrollOffset and passes the finite-axis check, but spreading it stores no x or y. The composition receives undefined axes and can produce a NaN frame.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: spread copies enumerable own properties instead of the validated axes
- confidence: sure

## Replacing a removed node within one edit transfers the old node's view state
- where: packages/core/src/core/scene/sessionHost.ts:82 (forgetGone)
- scenario: Scroll or preview a container, then batch its removal and the addition of a fresh container with the same explicit ID. At settlement getNode finds the replacement, so every session retains the old preview and scroll and shows them on the new container.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/kitOps.ts
- size: function
- cause: deferred cleanup tests ID existence instead of removal and replacement
- confidence: sure

## A sparse in-memory snapshot passes the shape check and fails during construction
- where: packages/core/src/core/scene/snapshotShape.ts:49 (assertSnapshotShape)
- scenario: Delete the first element of a mutable snapshot node array with delete and pass the snapshot directly to loadScene. The validator's forEach skips that slot, mapping preserves the hole, and a later loop reads undefined as a node spec. The loader should report the invalid slot with SnapshotShapeError.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: array validation skips missing elements
- confidence: sure

## A usable infinite LOD threshold makes a saved scene impossible to reopen
- where: packages/core/src/core/scene/snapshotShape.ts:142 (lodFault)
- scenario: Set a node's LOD to a box rung from 0 and a full rung from Infinity, which keeps the box at finite sizes. The scene accepts and renders that declaration and writes it to its snapshot. Passing that snapshot to loadScene throws SnapshotShapeError, even in memory or after using the codec that preserves Infinity.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: loader imposes a stricter threshold constraint than the writer and renderer
- confidence: sure

## Opening and discarding sessions can accumulate weak references indefinitely
- where: packages/core/src/core/scene/sessionHost.ts:107 (open)
- scenario: A long-lived scene repeatedly opens and discards transient editing sessions while its document stays static, with no touched-feed reader. Garbage collection can reclaim the session states, but their WeakRef wrappers remain in opened. Opening another session never prunes the set, so it grows until an unrelated call enumerates the sessions.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: dead weak references are pruned only during enumeration
- confidence: sure

## Changing an ordinary group's child list misses nodes that derive from the group
- where: packages/core/src/core/scene/sceneTouches.ts:164 (reached)
- scenario: Node D lists an ordinary group G in dependsOn and derives its box from the group's child list through DerivedDep.children. After adding the first child C to G, changesSince reports C and lists G as a changed parent, but never follows G's reverse dependencies, leaving an index for D stale.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: changed parents seed reachability only through child-derived ancestors
- confidence: sure

## Redo of a skipped coalesced edit overwrites a replacement node
- where: packages/core/src/core/scene/staleReplay.ts:141 (skips)
- scenario: With coalescing enabled, set A's pose twice within the window, remove A untracked, and undo the coalesced edit. Undo skips the first pose payload because A is absent. Add a replacement A untracked and redo. Redo applies the second pose payload to the replacement because its object differs from the one marked skipped, violating the paired no-op behavior.
- evidence: read
- severity: medium
- fix: packages/history/src/walk.ts, packages/core/src/core/scene/opTable.ts
- size: design
- cause: skip pairing relies on payload identity across coalesced history halves
- confidence: sure

## Files read

packages/core/src/core/scene/sceneSelection.ts
packages/core/src/core/scene/sceneState.ts
packages/core/src/core/scene/sceneTouches.ts
packages/core/src/core/scene/scrollOffsets.ts
packages/core/src/core/scene/serialization.ts
packages/core/src/core/scene/serializedTypes.ts
packages/core/src/core/scene/sessionHost.ts
packages/core/src/core/scene/snapshotShape.ts
packages/core/src/core/scene/snapshotShapeError.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 9 findings, files read: 12 -->
