## A story's capture for marks drops every canvas's pixels and every form control's live value
- where: packages/forge/src/shell/storyMarks.ts:57 (captureHost)
- scenario: a story that draws on a `<canvas>` (any weasel scene story) is exported with marks → `host.cloneNode(true)` copies the `<canvas>` element but not its bitmap, so the SVG base shows an empty box where the scene was; likewise an `<input>`/`<textarea>`/`<select>` the user typed in or changed shows its default attribute value, not its current `.value`/`.checked`. The capture should show what the host shows: canvases replaced by an `<img>` of `toDataURL()` (or drawn in), and control state written to attributes on the copy.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: DOM clone copies attributes, not canvas bitmaps or IDL state
- confidence: sure

## A file's shared load from an older setup or loader can land after a newer one and overwrite it
- where: packages/forge/src/shell/storyLoads.ts:146 (useStoryLoads request)
- scenario: `setup` (or `load`) changes while a file's load is pending → the next request starts a new `FileLoad` with the new setup, but the old request's `.then` still settles, because `reads.latest()` only checks that the file's import is unchanged. If the old `prepare` finishes last, its stories (prepared under the old setup) overwrite the new ones in `loaded`. Same for `loadIndexBundle` at line 129. A caller passing a fresh `setup` object each render also makes every sibling request start a new full load of the file (N prepares per file), each racing the others. The late answer should be dropped when `fileLoads.current.get(file) !== shared` (or setup/load no longer current).
- evidence: read
- severity: low
- size: function
- cause: staleness check covers imports only, not setup/load
- confidence: likely

## Picking a story the URL already names, into a different trial, keeps the URL's params and writes no in-place history entry
- where: packages/forge/src/shell/useRoute.ts:62 (setRoute), packages/forge/src/shell/tree/openStory.ts:15
- scenario: trial A shows story X with knobs set (URL `#/X?knob=…`); focus trial B showing Y and pick X in the tree → `openStory` swaps B to X and calls `setRoute(X, { inPlace: true })`; since `readRoute() === X` it only replaces the entry with A's params and ignores `inPlace`, so Back does not undo the swap as `crossesInPlace` expects, and the URL now attributes A's knobs to B's swap. The swap branch should still write a new entry (fresh params, `inPlace: true`) when the swapped trial is not the one the URL describes.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/tree/openStory.ts
- size: function
- cause: same-id short-circuit ignores options
- confidence: likely

## Revealing a component whose lone story was hoisted switches the sidebar to another view and opens a parent instead
- where: packages/forge/src/shell/tree/folderReveal.ts:31 (revealedFolderIn), packages/forge/src/shell/tree/StoryTree.tsx:126 (reveal)
- scenario: breadcrumb for `ui/KeyDiagram`, a component with one story `KeyDiagram` → `hoistLoneStories` turned its folder into a story node, so `folderAt` finds no folder at that path in any view; the walk climbs to `ui`, which exists only in the Tree view, so the sidebar switches from Components to Tree and opens `ui` rather than showing the `KeyDiagram` row. A reveal should also match a story node hoisted at that path (its `label`/entry title) in the current view.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/folderReveal.ts, packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: reveal only matches folder nodes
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
