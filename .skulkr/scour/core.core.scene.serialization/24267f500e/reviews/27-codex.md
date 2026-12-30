## Legacy localization can reintroduce page tilt after the loader strips it
- where: packages/core/src/core/scene/serialization.ts:165 (specsFromSerialized)
- scenario: Load a version 2 snapshot with a page node under an ordinary rotated group. The page's world pose can be upright already, or the loader can strip its saved tilt in `currentSpecs`. Decomposing that upright world pose against the group's rotated frame introduces counter-rotation in the page's stored pose. Construction rejects the resulting tilted page, so the documented upright-load recovery fails for this hierarchy.
- evidence: read
- severity: low
- size: function
- cause: page normalization precedes world-to-local conversion
- confidence: sure

## A removal subscriber can carry old previews and scroll into a later edit
- where: packages/core/src/core/scene/sessionHost.ts:98 (createSessionHost, forgetGone)
- scenario: Scroll a container and preview its pose, then remove it in an untracked edit. A scene subscriber sees the container missing and re-creates it with the same explicit id in a separate edit. The notifier calls scene subscribers before flushing settled callbacks, so `forgetGone` sees the replacement and keeps both old values. The completed removal should clear its view state. Replacing an id within the removing edit can still preserve that state.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/notifier.ts
- size: design
- cause: removal cleanup tests membership after subscriber edits
- confidence: sure

## History replay can put rotation back onto a page
- where: packages/core/src/core/scene/staleReplay.ts:54 (createStaleReplay, misfit)
- scenario: Start with a rotated ordinary group, record a pose edit that makes it upright, then make it a page with an untracked `setPage`. Undo the pose edit. The node passes replay's membership check and the op directly restores its old, rotated pose. The reverse sequence also breaks the invariant: undo setting the page field, rotate the ordinary group untracked, then redo the page field. Both steps should skip on own replay, as the corresponding writes are refused on a page through the regular setter.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/uprightPages.ts
- size: function
- cause: replay omits the page pose invariant
- confidence: sure

## Scrolling leaves its own children's version unchanged
- where: packages/core/src/core/scene/sceneTouches.ts:141 (createSceneTouches, poll)
- scenario: Read `childrenVersion(container)` for a fixed-frame container with plain children and no dependencies. Scroll it using `scene.scroll.set(container, { x: 0, y: 40 })`, as the wheel scroll action does. Their shown positions change relative to the container, but polling journals only the container's content. The version updates for the container's parent, while a reader caching the children's shown positions under `childrenVersion(container)` sees the old version and reuses stale positions.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/scene.ts, packages/core/src/core/scene/childrenVersions.ts
- size: function
- cause: scroll entries are journaled as node-only changes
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
packages/core/src/core/scene/specShape.ts
packages/core/src/core/scene/stackIndex.ts
packages/core/src/core/scene/staleReplay.ts
packages/core/src/core/scene/statedFields.ts

<!-- done: 4 findings, files read: 13 -->
