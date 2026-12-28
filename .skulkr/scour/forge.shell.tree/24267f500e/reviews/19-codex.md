## Capture loses styles that target the document root
- where: packages/forge/src/shell/storyMarks.ts:155 (captureHost)
- scenario: A story stylesheet uses `:root[data-theme="dark"] .sample { color: white }`. The live HTML root has the theme attribute and the sample is white. In the export the HTML stand-in is nested in the SVG foreignObject, so the copied selector no longer matches. Restating inherited properties on the host's parent cannot restore a rule targeting the sample itself.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: document-root selectors retain their original meaning inside an SVG document
- confidence: sure

## Changing the importer for an already loaded file leaves the old story in use
- where: packages/forge/src/shell/storyLoads.ts:200 (useStoryLoads)
- scenario: A mounted Workshop receives a new importers prop that maps its still-indexed story file to a replacement module. With the same index and setup, the accepted story and the cached fulfilled import survive the change. The effect only reloads missing files, and a later request for another entry from that file still reads the old import.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyImports.ts
- size: design
- cause: fulfilled imports keyed by file without importer identity
- confidence: sure

## Revealing a shared parent can select the wrong package's row
- where: packages/forge/src/shell/tree/folderReveal.ts:50 (revealedRowIn)
- scenario: In Components, package A has `ui/X` and `X`, so the first row sits under an `ui` group. Package B has `ui/Gallery` and `Gallery`, both tagged as galleries, so Gallery has a separate row standing for `ui`. Leave Components selected and click the `ui` breadcrumb in an open package B gallery trial. The first-view fallback to package A's row wins even though the next view contains the row on the originating story's chain.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: view priority applied before matching the originating story
- confidence: sure

## Breadcrumb reveal can leave the originating package hidden
- where: packages/forge/src/shell/tree/StoryTree.tsx:144 (StoryTree reveal)
- scenario: Two packages have rows under `ui`. Open a story from package B and then hide B with the package chips. Click `ui` in B's still-open trial. Because A still has visible stories under that path, unhiddenFor returns nothing. The reveal cannot see the originating story and shows A's row.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: hidden package recovery ignores the originating story
- confidence: sure

## Shared index pages leave the clicked alias folder closed
- where: packages/forge/src/shell/tree/StoryTree.tsx:126 (StoryTree openIndex)
- scenario: Give `Kit/Button` and `Kit/Buttons` the same meta id and distinct story exports. Each folder has its own children but carries the same index page. With default folds, click the noncanonical folder's label. openIndex removes the fold toggle and relies on route ancestors, which come from the shared page's canonical title. The clicked folder stays closed even though its page opened.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: title-based route expansion loses the activated alias
- confidence: sure

## Capture shifts story content left when an RTL scrollbar occupies space
- where: packages/forge/src/shell/storyMarks.ts:164 (captureHost)
- scenario: Capture an RTL story with horizontal overflow and a classic 15 px vertical scrollbar on the left. The host's picture translation subtracts the scrollbar width through clientLeft. The copied scroller also removes the scrollbar by changing overflow to visible, but compensates only for raw scrollLeft. The captured content is 15 px left of its measured position and can be clipped, while marks placed using storyBox stay at the measured position.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: scroller translation omits the gutter removed from the copy
- confidence: sure

## A refused same-story history push overwrites the entry it meant to preserve
- where: packages/forge/src/shell/useRoute.ts:187 (setRoute)
- scenario: The URL names B while the focused trial shows A. Click B to swap that trial in place when the browser refuses pushState, for example during Safari's history rate limit. writeHistory catches the refusal, then setRoute still stamps and truncates history records as if the push succeeded. If the subsequent stamp succeeds it overwrites the current entry, and even if it fails the swap is recorded under a step the browser never created. Back cannot reliably undo that trial swap.
- evidence: read
- severity: low
- fix: 
- size: design
- cause: writeHistory hides whether a history push succeeded
- confidence: sure

## Tree view offers an index page whose entire component was hidden
- where: packages/forge/src/shell/tree/buildTree.ts:129 (buildTree)
- scenario: Package A owns `Kit/Button` and package B owns `Kit/Button/Examples`. Hide A. Tree must still show the Button folder as an ancestor of B's Examples, but attaches A's index page from the full-index facts and clicking it opens A's hidden component. Components constructs its rows from the retained entries and has no A component row.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: establishing a structural folder also attaches the page of a filtered-out title
- confidence: sure

## A trial returning from document rendering can be declared frame-ready before the replacement frame reports
- where: packages/forge/src/shell/useStoryRegistry.ts:78 (useStoryRegistry)
- scenario: A mounted Workshop has no importers and a story's frame reports its schema. Supply importers so the story renders in the document, then remove them so it renders in a frame again at the same frame URL. The original frame's readiness survives both switches. RouteKnobs can apply link values using that old schema while the newly mounted frame has yet to report.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: frame readiness invalidation omits changes in rendering mode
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

<!-- done: 9 findings, files read: 15 -->
