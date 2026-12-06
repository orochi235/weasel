## An in-flight file load can restore stories removed from the index
- where: packages/forge/src/shell/storyLoads.ts:207 (prune)
- scenario: Open a story while its module or preparation is pending, then remove one export from its file while another export remains indexed. Pruning keeps the file load alive, so its old sibling snapshot can write the removed story or fault back into the maps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pruning invalidates file loads only when the whole file disappears
- confidence: sure

## Capture retains the password input's original value attribute
- where: packages/forge/src/shell/storyMarks.ts:49 (keepFormState)
- scenario: A story renders a password input with a default value. The deep clone retains its value attribute, and the password branch skips updating it, so the exported SVG embeds the original password in clear text despite the stated omission.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: skipping serialization of the live value leaves the cloned attribute intact
- confidence: sure

## Reloading a secondary story file can leave its component index on the loading screen
- where: packages/forge/src/shell/storyLoads.ts:193 (reload)
- scenario: Open the index for a component with a primary and secondary story file, then edit the secondary file while the index bundle is still loading. The edit invalidates the old bundle through trackedImports, but the pending index face is keyed by its primary file's generation. With no loaded value or fault to clear, the face never requests another bundle.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/instrumentCache.ts
- size: function
- cause: the pending index only tracks its primary file's reload generation
- confidence: sure

## A file's reload generation survives its removal
- where: packages/forge/src/shell/storyLoads.ts:207 (prune)
- scenario: Repeatedly edit and rename story files during a long workshop session. Each edit adds a per-file generation, and removing that file leaves its entry in the map indefinitely. Subsequent reloads copy the accumulated entries too.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pruning omits the generations map
- confidence: sure

## An older index-page request can overwrite a newer request
- where: packages/forge/src/shell/storyLoads.ts:156 (request)
- scenario: Ask for an index page with an asynchronous prepare, then open a second trial for the same page after changing setup. Let the new prepare finish before the old one. Both requests use the same import promises, so the older prepared bundle still passes the freshness guard and replaces the new one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: index requests track import identity without tracking the request or its inputs
- confidence: sure

## Renaming a story file under the same ID keeps the previous renderer or fault
- where: packages/forge/src/shell/useStoryRegistry.ts:74 (useStoryRegistry)
- scenario: Load a story, then move it to another file under the same story ID with a different renderer. The index change drops the old import but preserves the ID's loaded value. The instrument rebuilds for the new entry and still renders the old module, with no pending face to request the new file. A recorded fault similarly survives the move.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: loaded state is pruned by ID alone
- confidence: sure

## An open index page can retain stories removed from its component
- where: packages/forge/src/shell/useStoryRegistry.ts:72 (useStoryRegistry)
- scenario: With a multi-file component index loaded, remove its secondary file from the index. The page keeps the same ID and primary file. Pruning keeps the bundle, and a reload of the removed file cannot discover that the page previously depended on it. The open index still lists stories that can no longer be opened.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: cached bundles are retained without checking their component membership
- confidence: sure

## A shared breadcrumb path can scroll to another package's folder
- where: packages/forge/src/shell/tree/folderReveal.ts:17 (rowAt)
- scenario: In Components, use the supported layout with two package grouping folders at the same path, such as the two ui folders in StoryTree.test.tsx. Click the ui breadcrumb from the trial in the second package. The first matching path wins, so the sidebar opens and scrolls the other package's ui row.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Crumbs.tsx, packages/forge/src/shell/treeReveal.ts, packages/forge/src/shell/tree/StoryTree.tsx
- size: design
- cause: reveal events omit the source entry or package needed to resolve ambiguous paths
- confidence: sure

## Revealing the parent of a folded gallery switches away from its gallery row
- where: packages/forge/src/shell/tree/buildTree.ts:48 (foldGalleries)
- scenario: Gallery collapses ui/Cursors/Gallery into a row labeled Cursors. Clicking the Cursors breadcrumb asks for ui/Cursors, but the visible row only retains ui/Cursors/Gallery. Reveal misses that row and either jumps to an unrelated ancestor in another view or does nothing if the project contains only those galleries.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/folderReveal.ts
- size: function
- cause: the folded gallery discards the path represented by its visible label
- confidence: sure

## A component can change its Lab badge as sidebar filters change
- where: packages/forge/src/shell/tree/buildComponents.ts:27 (buildComponents)
- scenario: Give one title a regular story tagged lab and a gallery story without lab. Components derives a page from just the regular story and marks its row Lab, but opening it resolves the full workshop index page whose common tags lack lab. The sidebar badge describes a different page from the one it opens. Tree independently derives the same subset metadata.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: view-specific story subsets recompute metadata for shared page IDs
- confidence: sure

## A reveal never considers an empty first title segment
- where: packages/forge/src/shell/tree/folderReveal.ts:37 (revealedRowIn)
- scenario: A title /ui produces a real first folder at the empty path in Tree. Clicking that breadcrumb passes an empty string, and the loop exits before inspecting that row in any view.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the empty path doubles as the iteration sentinel
- confidence: sure

## A synchronous importer failure escapes the story fault UI
- where: packages/forge/src/shell/storyLoads.ts:124 (importOf)
- scenario: A custom importer throws synchronously before returning its promise, for example because its runtime module lookup fails. Opening a regular story calls that importer outside the rejection handlers and throws from the React effect, instead of showing the story fault. The index-page path wraps the same call in an async function and records the failure.
- evidence: read
- severity: low
- fix:
- size: line
- cause: importer invocation precedes promise normalization
- confidence: sure

## Nested content can overflow without making the story scroller keyboard-focusable
- where: packages/forge/src/shell/useOverflowing.ts:19 (useOverflowing)
- scenario: A story adds a wide absolutely positioned child inside a fixed-size, relatively positioned wrapper with visible overflow. The scrolling element's scrollWidth grows while its own box and the direct wrapper's box keep their sizes. The nested insertion triggers none of the hook's observers, and StoryScroller keeps its old tab-stop state.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only direct child-list mutations and box resizes trigger measurement
- confidence: sure

## An older disconnect removes a replacement frame when both use the same send function
- where: packages/forge/src/shell/trialFrames.ts:58 (createTrialFrames)
- scenario: Connect twice for the same trial using a stable transport send callback and a new audit callback. Call the first disconnect. It deletes the second registration and its reports even though the replacement still owns the trial.
- evidence: read
- severity: low
- fix:
- size: function
- cause: send function identity stands in for connection identity
- confidence: sure

## Same-story in-place navigation changes the hash without notifying knob sync
- where: packages/forge/src/shell/useRoute.ts:68 (setRoute)
- scenario: Keep a routed trial showing story A with a nondefault knob, then use an index card in another trial to swap that trial to A. The route write clears the params with pushState, which emits no hashchange. If the same A trial still owns knob sync and its config has not changed, its knob effect never reruns and a copied link loses the displayed setting.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/RouteKnobs.tsx
- size: function
- cause: same-ID route writes bypass the event used to synchronize URL params
- confidence: likely

## Mark export loses web components' shadow content
- where: packages/forge/src/shell/storyMarks.ts:100 (captureHost)
- scenario: Mark a story rendered by a custom element whose buttons and labels live inside an ordinary open shadow root. The exported SVG contains the custom-element shell with no shadow markup, so the marks appear over missing content. Even a clonable shadow root is omitted by XMLSerializer.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: DOM clone and XML serialization only preserve the exported light DOM
- confidence: sure

## Whole-content export reflows viewport-relative story layout under the marks
- where: packages/forge/src/shell/storyMarks.ts:98 (captureHost)
- scenario: Mark an element positioned at 50cqb down a 400px-high story host whose scroller has 1,200px of content. The export makes the host 1,200px high and the shell uses that host as the size container. The element moves from y=200 to y=600 in the capture while the mark retains its original content coordinate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: capture expands the same box that defines the story's viewport units
- confidence: sure

## A capture restores the first option when a single select has no selection
- where: packages/forge/src/shell/storyMarks.ts:53 (keepFormState)
- scenario: A story clears a single select via selectedIndex = -1. The exported options have no selected attributes, which makes the reconstructed select pick its first enabled option. The original is blank. An indeterminate checkbox similarly becomes an ordinary checked or unchecked control because only checked is serialized.
- evidence: read
- severity: low
- fix:
- size: function
- cause: serialized attributes cannot represent these live control states
- confidence: sure

## Story capture can start before the frame it waits for has painted
- where: packages/forge/src/shell/storyShow.ts:12 (afterPaint)
- scenario: A story draws its initial canvas pixels in an animation frame scheduled after the reveal's frame callback, such as by another callback during that render opportunity. The show promise resolves inside the pre-paint callback and its continuation can take the capture before drawing, producing a blank canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a single requestAnimationFrame callback runs before paint
- confidence: likely

## Revealing a folder represented by a hoisted story skips opening the story
- where: packages/forge/src/shell/tree/StoryTree.tsx:143 (reveal)
- scenario: A component has one story named after itself, so its sidebar folder is represented by a story row. Open its index page directly by URL and click the component breadcrumb. The reveal finds and scrolls the hoisted row, but leaves the index page open. Clicking that same row activates the story.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reveal dispatches activation only for folders with an index page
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
<!-- done: 19 findings, files read: 15 -->
