## A story whose export is missing faults every sibling, and a sibling's later settle wipes that fault, leaving the missing story stuck as "loading"
- where: packages/forge/src/shell/storyLoads.ts:146 (useStoryLoads → request)
- scenario: file `x.stories.tsx` is indexed with exports `A` and `B`; an edit renames `B` before the index catches up. Requesting `B`: `shared.result` lacks `B`, the throw goes to `.catch` → `fail(ids, …)` with `ids = [A, B]`, so `A` gets a fault "has no story export B" it does not have. Then a trial requests `A` (or `A`'s request lands after `B`'s): `settle(ids, result)` drops the faults of *all* `ids`, including `B`'s, although `result` holds no `B`. `B`'s instrument goes back to `pendingInstrument` with no fault and the same `generation`, so its `<StoryLoad key={generation}>` does not remount or ask again: `B` shows a loading face forever instead of the error. Should fail only `[entry.id]` on a missing export, and settle should clear faults only for the ids `result` actually holds.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: fault set/clear scoped to the whole file instead of the entries resolved
- confidence: likely

## A failed import is cached for good: a transient fetch failure can only be retried by editing the file
- where: packages/forge/src/shell/storyLoads.ts:91 (useStoryLoads → importOf)
- scenario: a dynamic `import()` of a story module rejects (dev server restarting, network blip, a syntax error fixed by a dependency rather than the story file). The rejected promise stays in `imports.current`, and `fileLoads` reuses it since `shared.module === module`; every later request answers the same rejection. Only `reload(file)` (an HMR of that very file) or the importer being missing-then-added clears it. The story stays faulted after the cause is gone, until the page reloads. Should drop the file's import (and fileLoad) when it rejects, so the next request imports again.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: rejected promise memoized
- confidence: likely

## A capture shows form controls at their default value, not what the user set
- where: packages/forge/src/shell/storyMarks.ts:58 (captureHost)
- scenario: a story with a text input the user typed into, a checkbox they ticked, or a `<select>` they changed is exported with marks. `host.cloneNode(true)` copies attributes, not the live `value`/`checked`/`selected` properties, and `XMLSerializer` serializes attributes, so the picture shows the input empty and the checkbox unticked while the marks were drawn over the state on screen. Should write each control's current state back to attributes on the copy before serializing (canvas content is likewise lost and would need a data-URL `<img>`).
- evidence: read
- severity: low
- size: function
- cause: cloneNode drops live form state
- confidence: sure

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

<!-- done: 3 findings, files read: 15 -->
