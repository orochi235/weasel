## A story missing from its module faults every sibling of its file, or none, depending on request order
- where: packages/forge/src/shell/storyLoads.ts:139 (useStoryLoads → request)
- scenario: file `A.stories.tsx` is indexed with exports `One` and `Two`, but the module holds only `One` (an export renamed or removed before the index catches up, or a loader that drops one). Both entries call `request` on the same `shared.result`. Its callbacks run in request order. For `Two`, `!result.has(entry.id)` throws and the catch calls `fail(ids, …)` with **every** sibling id, so `One` gets the fault "has no story export Two" even though it loaded. For `One`, `settle(ids, result)` clears faults for every id in `ids`, including `Two`, which has no entry in `result`. If `Two` was asked for first, `One`'s later settle wipes `Two`'s fault: `Two` ends with neither a load nor a fault and stays pending forever. If `One` was asked for first, both end faulted. Expected: only `Two` faulted, `One` loaded, whatever the order.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: the per-entry failure is reported, and faults cleared, over the whole file's id list
- confidence: sure

## A story capture draws every `<canvas>` in the story blank, and loses typed form values
- where: packages/forge/src/shell/storyMarks.ts:58 (captureHost)
- scenario: a story renders a weasel scene, a chart, or any other bitmap into a `<canvas>`, and the user exports annotations, which take their base from `captureHost`. `host.cloneNode(true)` copies the canvas element but not its pixels, and `XMLSerializer` writes an empty `<canvas>`, so the exported picture shows an empty box where the story's content was. Likewise an `<input>`/`<textarea>` the user typed into serializes its `value` attribute, not the live `.value`, so it shows the default text. Expected: each canvas drawn into the copy (for example as an `<img src=toDataURL()>`) and live control values written back as attributes before serializing.
- evidence: read
- severity: medium
- size: function
- cause: DOM clone carries attributes only, not canvas bitmaps or live control state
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

<!-- done: 2 findings, files read: 15 -->
