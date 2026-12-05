## One missing export faults every story in its file, and a sibling's load then clears that fault
- where: packages/forge/src/shell/storyLoads.ts:139 (useStoryLoads request)
- scenario: a file's index lists `A` and `B`, but the module no longer exports `B` (renamed while the index is stale, or a loader that skips it). Requesting `B` throws inside the shared `.then`, and `fail(ids, …)` writes the "no story export B" fault onto every sibling id, `A` included, even though `A` loaded and sits in `loaded`. Then a later request for `A` succeeds and `settle(ids, result)` deletes the faults for all ids, `B`'s included, so `B` is left neither loaded nor faulted and shows as pending forever. The outcome depends on the order of requests. Instead, the fault should go on `entry.id` alone, and `settle` should clear faults only for the ids that `result` holds.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: fault/settle scoped to whole file instead of resolved ids
- confidence: likely

## A load started under an older setup or loader can land after the newer one and overwrite it
- where: packages/forge/src/shell/storyLoads.ts:139 (useStoryLoads request, `reads.latest()`)
- scenario: the workshop's `setup` (or `load`) changes while a file's load is in flight. The next request starts a new `FileLoad` from the same import promise. Both results pass `reads.latest()`, which compares only the import promises and not the setup. If the old `prepare` is slower, its result settles last and puts stories prepared with the stale setup into `loaded`. A load should settle only while it is still the file's entry in `fileLoads`.
- evidence: read
- severity: low
- size: line
- cause: staleness check ignores setup/load identity
- confidence: likely

## Capturing a story for marks drops canvas pixels and live form values
- where: packages/forge/src/shell/storyMarks.ts:58 (captureHost)
- scenario: a story renders a `<canvas>` (most weasel stories do) or a text field the user has typed into. `host.cloneNode(true)` copies neither the canvas bitmap nor the `value`, `checked` and `selected` properties. The exported annotated picture therefore shows blank canvases and the default form values under the marks, not what the reader marked up. Each canvas should be swapped for an `<img>` of its `toDataURL()`, and live values written back into attributes on the copy.
- evidence: read
- severity: medium
- size: function
- cause: DOM clone does not carry runtime state
- confidence: likely

## A reveal whose row never renders leaves a pending scroll that fires on some later, unrelated commit
- where: packages/forge/src/shell/tree/folderReveal.ts:45 (useRowScroll)
- scenario: a breadcrumb reveal asks to scroll to a row, but the row does not render: the user types a filter that hides it, or folds an ancestor before the row commits. `scrollTo.current` keeps the id with no limit. Much later, when the user clears the filter or expands that folder, the effect finds the row and scrolls the sidebar to it unasked. The request should be dropped when nothing matches after the commits that follow the reveal, or when the user next interacts with the tree.
- evidence: read
- severity: low
- size: function
- cause: pending request never expires
- confidence: likely

## Files read
packages/forge/src/shell/storyLoads.ts
packages/forge/src/shell/storyMarks.ts
packages/forge/src/shell/storyShow.ts
packages/forge/src/shell/tree/StoryTree.tsx
packages/forge/src/shell/tree/buildComponents.ts
packages/forge/src/shell/tree/buildTree.ts
packages/forge/src/shell/tree/folderReveal.ts
packages/forge/src/shell/tree/openStory.ts
packages/forge/src/shell/tree/sidebarViews.ts
packages/forge/src/shell/tree/treeRows.tsx
packages/forge/src/shell/treeReveal.ts
packages/forge/src/shell/trialFrames.ts
packages/forge/src/shell/useOverflowing.ts
packages/forge/src/shell/useRoute.ts
packages/forge/src/shell/useStoryRegistry.ts

<!-- done: 4 findings, files read: 15 -->
