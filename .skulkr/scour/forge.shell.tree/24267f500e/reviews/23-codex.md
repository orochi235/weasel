## A hidden component keeps its clickable index page in Tree view
- where: packages/forge/src/shell/tree/buildTree.ts:129 (buildTree)
- scenario: Give one package the title `Widgets` and another package the title `Widgets/Button`. Hide the first package in Tree view. The descendant still creates the `Widgets` folder, and the full-index facts attach the hidden component's page to it. Clicking the remaining grouping row opens a component from the package just turned off.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ancestor folders inherit full-index pages without checking retained title membership
- confidence: sure

## A deep link leaves a secondary-file story under a collapsed package folder
- where: packages/forge/src/shell/tree/StoryTree.tsx:34 (isOpen)
- scenario: Put `Controls/Buttons/Button` and `Controls/Forms/Button` in Kit so Components widens the labels into folders. Add a story to the first title from Extra, with Kit's Button.stories.tsx as primary. Open the Extra story by URL with no stored folds. Components puts it under the Kit-scoped Buttons folder, but the route compares that scope to Extra and leaves the story hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: route ancestry uses the story file's library while the tree uses the primary file's library
- confidence: sure

## Jumping back over a typed route can undo a swap in the wrong trial
- where: packages/forge/src/shell/useRoute.ts:271 (swapsCrossed)
- scenario: In one trial open A, click B to swap it in place, type the hash for C so RouteOpener swaps the same trial to C, then click D. Focus a second trial showing Z and jump directly back to A using the browser history menu. The replay changes D to C but has no C-to-B transition, so it skips B-to-A. RouteOpener then looks for the trial still showing D, fails to find it after replay, and opens A in the focused Z trial. The first trial should return to A and Z should stay open.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: design
- cause: history replay silently skips same-slot transitions made on typed routes
- confidence: sure

## A scrolled story's export drops URL-backed images
- where: packages/forge/src/shell/storyMarks.ts:146 (captureHost)
- scenario: Add a normal same-origin image to a story with an imported asset URL used as an img src, then export the marked story as PNG. The cloned image still references the external asset. Labkit rasterizes the serialized SVG as an image, where the browser blocks external subresources, leaving the visible story image blank in the export.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts
- size: design
- cause: document capture serializes asset references without embedding their bytes
- confidence: sure

## A failed history push can replace the step it was meant to follow
- where: packages/forge/src/shell/useRoute.ts:187 (setRoute)
- scenario: With B in the URL and an A trial focused, click B to swap A in place. If Safari rejects the same-story pushState because of its history API rate limit, setRoute still attempts to stamp a new step onto the current entry and records a swap at that step. If the stamp is also rejected the recorded step is unreachable. If it succeeds the prior entry is overwritten. In either case there is no separate entry for Back to undo the swap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: history writes swallow failure without returning success to the route transaction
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

<!-- done: 5 findings, files read: 15 -->
