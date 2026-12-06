## An in-flight file load can restore a story removed from the index
- where: packages/forge/src/shell/storyLoads.ts:173 (useStoryLoads)
- scenario: Open a file with stories A and B and remove B from the index while prepare is pending. Pruning retains the file's import and load because A still uses it. If no new request replaces the shared load, its completion puts B back in the loaded or fault map. Removed entries should stay pruned.
- evidence: read
- severity: medium
- size: function
- cause: completion checks file identity without validating entry membership
- confidence: sure

## Reload counters accumulate for files deleted during a workshop session
- where: packages/forge/src/shell/storyLoads.ts:207 (prune)
- scenario: Repeatedly add, edit and remove story files in a running workshop. Each edited file gains a generation entry, but removing it only clears the import, load and missing caches. The generation map retains all reloaded paths and each subsequent reload copies the entire map.
- evidence: read
- severity: low
- size: line
- cause: generation map omitted from pruning
- confidence: sure

## Annotation captures lose the mixed state of indeterminate checkboxes
- where: packages/forge/src/shell/storyMarks.ts:49 (keepFormState)
- scenario: Export a story with a partially selected group whose parent checkbox has its indeterminate property set. The serialized capture shows an ordinary checked or unchecked box and any :indeterminate styling no longer applies. The picture should preserve the mixed state visible in the story.
- evidence: read
- severity: medium
- size: function
- cause: property-only checkbox state cannot travel through checked markup
- confidence: sure

## Capture requests can hang while the workshop tab is in the background
- where: packages/forge/src/shell/storyShow.ts:12 (afterPaint)
- scenario: Start an annotation export that mounts an offscreen story, then switch tabs before its fonts finish. Once fonts are ready the export waits for a requestAnimationFrame in the hidden document, which may be suspended indefinitely until the tab is shown. The caller cannot finish the export or release the held story while it waits.
- evidence: read
- severity: low
- size: function
- cause: promise resolution relies exclusively on a visible animation frame
- confidence: likely

## Breadcrumb reveal picks an arbitrary package when folders share a path
- where: packages/forge/src/shell/tree/folderReveal.ts:21 (rowAt)
- scenario: In Components, two libraries can each have a group at the same path, as covered by the shared-folders tests. Open a story under the second library's group and click the crumb for the shared path. The lookup returns the first group at that path and scrolls to and opens it, even though the crumb belongs to the other group.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx, packages/forge/src/shell/treeReveal.ts, packages/forge/src/shell/Crumbs.tsx
- size: design
- cause: reveal addresses folders by unscoped path
- confidence: sure

## Visible descendants prevent breadcrumb reveal from restoring a hidden component
- where: packages/forge/src/shell/tree/sidebarViews.ts:60 (unhiddenFor)
- scenario: Keep a trial of package A's `Components/Button` open, hide A, and leave package B's `Components/Button/Variants` visible. Click the Button breadcrumb in the open trial. The visible descendant blocks unhiding A, and the reveal can land on a structural folder that cannot open Button's index page. The breadcrumb should restore the package needed for its component.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: an exact component and its descendants are treated as interchangeable during reveal
- confidence: sure

## Components can badge an index page with a different package from its header
- where: packages/forge/src/shell/tree/buildComponents.ts:35 (buildComponents)
- scenario: Give a supplementary file in library A and a primary `Button.stories.tsx` in library B the same Button title, with A encountered first. Components tags the row A and uses A for nesting and disambiguation. Opening the page shows B in its header because the bundle picks the primary file.
- evidence: read
- severity: low
- size: function
- cause: sidebar chooses the first encountered entry while the page chooses the primary file
- confidence: sure

## Clicking an already routed pending trial drops the instruction to keep its knobs
- where: packages/forge/src/shell/useRoute.ts:60 (setRoute)
- scenario: Restore a focused trial with changed knobs and a URL already naming its story without params. Click that same story while its schema is still loading. openStory passes fromTrial, but setRoute discards it on the same-story branch. When the schema arrives, RouteKnobs reads the empty URL into the trial and replaces its saved knobs with defaults.
- evidence: read
- severity: medium
- size: line
- cause: same-story return bypasses the fromTrial option
- confidence: sure

## A previous frame's disconnect can detach a newer connection
- where: packages/forge/src/shell/trialFrames.ts:58 (createTrialFrames)
- scenario: Reconnect a trial with the same stable send function and a new audit function, then invoke the original disconnect. The registry removes the newer frame and its data, although the disconnect contract says it leaves replacement connections standing.
- evidence: read
- severity: low
- size: function
- cause: send function identity is used as the connection token
- confidence: sure

## Overflow changes inside a fixed-size story child can leave the scroller inaccessible
- where: packages/forge/src/shell/useOverflowing.ts:19 (useOverflowing)
- scenario: Add content inside a fixed-height story wrapper with visible overflow, producing overflow in StoryScroller for the first time. Neither observed border box changes, and the new nodes are descendants, so the hook never rechecks. The scroller remains without its keyboard tab stop and named region.
- evidence: read
- severity: medium
- size: function
- cause: observation misses changes to scroll extent without a direct child resize
- confidence: sure

## Renaming a story file under the same ID can keep its old render or fault
- where: packages/forge/src/shell/useStoryRegistry.ts:74 (useStoryRegistry)
- scenario: Replace `Old.stories.tsx` with `New.stories.tsx` using the same title and export so the ID survives. The pruning key notices the file change, but loaded stories, faults and frame readiness survive by ID. The rebuilt document instrument can still render the old module indefinitely because only a pending instrument requests the new one.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: pruning compares entry IDs without invalidating entries whose source file changed
- confidence: sure

## Reloading a secondary file can strand a pending component index page
- where: packages/forge/src/shell/storyLoads.ts:188 (reload)
- scenario: Open a component index backed by primary file A and secondary file B, and edit B while the bundle's first load is awaiting imports or preparation. Reload invalidates the old bundle and bumps B's generation. The still-pending instrument is keyed by A's generation, so its effect does not ask again and the old result is discarded.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/instrumentCache.ts
- size: function
- cause: index-page request generation follows only its primary file
- confidence: sure

## Back can replace the wrong trial after a swap to an already open story
- where: packages/forge/src/shell/tree/openStory.ts:17 (openStory)
- scenario: With A open on the left and B focused on the right, click A in the tree to swap the right trial to A. Press Back. The route stores that an in-place swap happened without identifying the trial. RouteOpener finds the first A, so the left trial becomes B and the right trial remains A. Back should restore B on the right.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: design
- cause: history records the kind of swap without the trial that received it
- confidence: sure

## Changing the index can leave a loaded component page listing removed stories
- where: packages/forge/src/shell/useStoryRegistry.ts:75 (useStoryRegistry)
- scenario: While the Button index page is open, remove a secondary Button file from a live index without editing the primary file. The surviving synthetic index entry keeps its ID, so prune keeps the previously assembled bundle. The page can still render the removed story and its link cannot open a trial for it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: bundle validity tracks its own ID without tracking component membership
- confidence: sure

## New workshop load parameters can leave an open story on its old schema
- where: packages/forge/src/shell/useStoryRegistry.ts:81 (useStoryRegistry)
- scenario: Change a workshop's setup parameters or custom story loader with a document story already open. Updating setup can rebuild the instrument, but it still consumes the loaded story and its old schema. Updating the loader alone does not invalidate the instrument either. The current loader and parameters should determine the open story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: changing load inputs does not invalidate loaded outcomes or pending requests
- confidence: sure

## A discarded render can cancel an otherwise valid story load
- where: packages/forge/src/shell/storyLoads.ts:210 (prune)
- scenario: Start loading a story, then start a React transition that removes it from the index but suspends before commit. Prune mutates the live import and load maps during the attempted render. If React discards the attempt, the committed story is still pending, but its result fails latest and its existing load effect has no reason to retry.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useStoryRegistry.ts
- size: function
- cause: speculative render mutates shared in-flight caches
- confidence: sure

## PNG annotation exports omit ordinary story images loaded by URL
- where: packages/forge/src/shell/storyMarks.ts:100 (captureHost)
- scenario: Export PNG with a mark over a story's same-origin image supplied by a regular URL. The clone keeps the URL, and labkit rasterizes the composed SVG as an image, where external subresources are disabled. The mark can survive while the picture beneath it is missing.
- evidence: read
- severity: medium
- size: design
- cause: the serialized SVG references external resources instead of embedding their rendered content
- confidence: sure

## Enlarging the capture viewport can move content away from its marks
- where: packages/forge/src/shell/storyMarks.ts:98 (captureHost)
- scenario: Mark an element positioned after a `100cqb` section inside a 300px-tall story that scrolls. The export enlarges the story host to its entire scroll extent. The section expands because the host is its size container, moving the marked element while the marks remain in the original coordinates.
- evidence: read
- severity: medium
- size: design
- cause: full-content capture changes the original layout constraints
- confidence: sure

## Canvas replacements can grow when the story uses padding or borders
- where: packages/forge/src/shell/storyMarks.ts:71 (keepCanvases)
- scenario: Capture a canvas with a content-box inline width and an inline border or padding. The replacement copies those styles and sets its CSS width to offsetWidth, which already includes the border and padding. The replacement grows and can displace subsequent content under its marks.
- evidence: read
- severity: low
- size: function
- cause: border-box measurements are applied as content-box dimensions
- confidence: sure

## Offscreen exports can use dimensions measured before the story was mounted
- where: packages/forge/src/shell/storyMarks.ts:122 (storyMarks)
- scenario: Export a long scrollable story while its trial is far enough out of view that the host has unmounted its contents. The target reports only the empty host's dimensions. The base later mounts the story and captures the full extent, but labkit already fixed the output size and mark coordinates from the earlier target, so the base is shrunk or letterboxed and misaligned.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/capture.ts
- size: design
- cause: annotation geometry is sampled before the asynchronous capture reveals content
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

<!-- done: 20 findings, files read: 15 -->
