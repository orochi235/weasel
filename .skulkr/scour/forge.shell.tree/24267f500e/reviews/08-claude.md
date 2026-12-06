## captureHost exports every `<canvas>` in a story blank
- where: packages/forge/src/shell/storyMarks.ts:58 (captureHost)
- scenario: a story that draws to a `<canvas>` (most weasel stories: SceneCanvas, charts) is annotated and exported → `host.cloneNode(true)` copies the canvas element but not its bitmap, so the SVG base shows an empty box under the marks. Should replace each cloned canvas with an `<img>` of `canvas.toDataURL()` (and likewise copy live `value`/`checked` of form controls, which `cloneNode` also drops, since it serializes attributes only)
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: DOM clone drops canvas pixels and live control state
- confidence: sure

## A breadcrumb reveal of a folder in a hidden package silently lands on its parent, or does nothing
- where: packages/forge/src/shell/tree/StoryTree.tsx:120 (reveal)
- scenario: package `ui` is turned off in the Packages chips; a breadcrumb asks to reveal `ui/Button` → `nodesOf` lists only kept entries, so no view holds the path or any ancestor, `revealedFolderIn` returns undefined and nothing happens. The reveal clears the text filter so the folder can show but leaves the package filter that hides it; it should un-hide the folder's package (as it clears `query`) before searching
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/StoryTree.tsx, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: reveal searches the filtered views
- confidence: likely

## A file-level load failure records faults but leaves the entries' old stories loaded
- where: packages/forge/src/shell/storyLoads.ts:107 (request → fail)
- scenario: a file loaded under one setup; the setup (or `load`) changes and a new request starts a fresh `FileLoad`, whose `loadModule(...)` throws → `fail(ids, …)` adds each id to `faults` but, unlike `settle`, does not delete it from `loaded`, so the entry holds both a story and a fault at once and readers see whichever they check first. `fail` should drop the ids from `loaded` the way `settle` does for `failed`
- evidence: read
- severity: low
- size: line
- cause: two settle paths answer differently
- confidence: likely

## A load started under an older setup can land after, and overwrite, one started under the newer setup
- where: packages/forge/src/shell/storyLoads.ts:157 (request)
- scenario: entry A requests with setup S1; setup changes to S2 and entry B requests, starting a second `FileLoad` from the same import → both `.then`s pass `reads.latest()` (it checks only the import promise), and since each awaits `prepare` per story, S1's result can settle after S2's, putting stories prepared with the stale setup into `loaded`. The staleness check should also compare the file's current `FileLoad` (`fileLoads.current.get(file) === shared`)
- evidence: read
- severity: low
- size: function
- cause: staleness check ignores setup/load changes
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
