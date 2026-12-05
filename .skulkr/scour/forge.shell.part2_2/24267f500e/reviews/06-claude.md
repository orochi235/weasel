# Findings: forge.shell.part2_2

## `show()` hangs when one holder's release and another's `show` land in the same React batch
- where: packages/forge/src/shell/storyShow.ts:31 (useStoryShow)
- scenario: a trial's host is out of view and held by one caller (an a11y `audit` in TrialHost, or a marks capture via `storyMarks` `base`). That caller's `release()` (`setHeld(n => n - 1)`) and a second caller's `show()` (`waiters.push`, `setHeld(n => n + 1)`) run before React renders, e.g. an audit finishing while an export's capture starts, or two captures of one trial. The batched updates go n → n−1 → n, React bails out on the unchanged `held`, the effect keyed on `[host, live, held, waiters]` does not run again, and the new waiter stays in `waiters`. The second `show()` never resolves until some unrelated change to `host`/`live`/`held`, and the audit or export hangs. The waiter should be picked up whatever the net count is.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyShow.ts
- size: function
- cause: the effect is triggered by a net count, not by a waiter being queued
- confidence: likely

## Revealing a component whose lone story was hoisted opens its parent folder instead
- where: packages/forge/src/shell/tree/folderReveal.ts:27 (revealedFolderIn)
- scenario: a breadcrumb asks `revealInTree('ui/KeyDiagram')` for a component whose single story restates its name. `hoistLoneStories` (buildTree.ts:58) turned that folder into a story node, so `folderAt` finds no folder at that path in any view. The loop then walks up to `ui`, and StoryTree's `reveal` opens and scrolls to `ui` (and opens `ui`'s index page if it has one). The component's own row is never scrolled to or opened. Expected: show the hoisted story row, which stands in for that folder.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: reveal searches folder nodes only, but hoisting removes the folder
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
