## Renaming a story file leaves its previous module on screen
- where: packages/forge/src/shell/useStoryRegistry.ts:74 (useStoryRegistry)
- scenario: Load a story in the workshop document, then rename its source file while keeping its title and export. The new index triggers pruning and drops the old file import, but the story's id is unchanged so its loaded value survives. The instrument for the renamed entry uses that old value and never mounts a pending face to request the new file.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: entry state pruned by id alone
- confidence: sure

## A pending file load can restore a removed story
- where: packages/forge/src/shell/storyLoads.ts:173 (useStoryLoads)
- scenario: Open a story while an asynchronous prepare is pending, then remove one of its sibling exports from the index while leaving the same file and another export. Pruning keeps the file's import and pending result, so its completion passes the latest check and repopulates state for the removed id. Reintroducing that id can then display the old prepared story without loading it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useStoryRegistry.ts
- size: function
- cause: file identity does not invalidate an obsolete sibling snapshot
- confidence: sure

## Reload generations accumulate for removed story files
- where: packages/forge/src/shell/storyLoads.ts:207 (useStoryLoads)
- scenario: In a long-running workshop, edit and then retire story files, or repeatedly rename files after edits. Reload assigns a map entry per file and index pruning removes other per-file state but keeps all these generations indefinitely.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generations omitted from pruning
- confidence: sure

## A stale disconnect clears a replacement that reuses its sender
- where: packages/forge/src/shell/trialFrames.ts:58 (createTrialFrames)
- scenario: Connect a trial twice with the same send callback and a new audit callback, then run the first connection's disconnect. The replacement disappears because both connections have the same sender, despite connect's documented cleanup behavior.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sender equality used as connection identity
- confidence: sure

## An overflowing scroller still reports overflow after its element is removed
- where: packages/forge/src/shell/useOverflowing.ts:10 (useOverflowing)
- scenario: Pass an overflowing element and then pass null while keeping the hook mounted. The observers are removed, but the hook keeps returning true until another element is supplied.
- evidence: read
- severity: low
- fix:
- size: line
- cause: null target does not clear the last measurement
- confidence: sure

## A breadcrumb can reveal an ordinary folder in place of a hidden component
- where: packages/forge/src/shell/tree/sidebarViews.ts:61 (unhiddenFor)
- scenario: Hide the package containing the stories of `ui/Editor` while keeping a different package's `ui/Editor/Toolbar` visible. Click the Editor breadcrumb of an open Editor trial. The visible descendant prevents the package from being restored, and the Tree view can supply an Editor folder with no index page. The reveal opens that folder instead of revealing the Editor component row and opening its index page.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: descendant visibility masks a hidden exact match
- confidence: sure

## A shared component's package badge depends on story order
- where: packages/forge/src/shell/tree/buildComponents.ts:36 (buildComponents)
- scenario: Put the primary `Button.stories.tsx` in the UI package and supplemental stories with the same `ui/Button` title in another configured library. List the supplemental file first. The Components row takes the supplemental package badge, while the index page chooses Button.stories.tsx as primary and identifies the component as UI.
- evidence: read
- severity: low
- fix:
- size: line
- cause: library taken from first story instead of primary entry
- confidence: sure

## Overflow from nested content can leave a story scroller inaccessible by Tab
- where: packages/forge/src/shell/useOverflowing.ts:13 (useOverflowing)
- scenario: A story renders a fixed-height wrapper in the scroller and later expands content that extends beyond that wrapper with visible overflow. The scroller's scrollHeight grows, but its box and its direct child's border box stay unchanged and the scroller's own child list stays unchanged. The scroller keeps its old overflowing value and StoryScroller omits the tab stop and region label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observers only cover direct child changes and box resizing
- confidence: sure

## Capture resizing can move story content away from its marks
- where: packages/forge/src/shell/storyMarks.ts:98 (captureHost)
- scenario: Mark an element positioned one trial-height down by a `100cqb` margin inside a vertically overflowing story. The SVG gives the copied host the whole scrollHeight as its height. Because the host is a size container, the margin resolves against the enlarged host and the element moves or is clipped while the mark stays at its original content coordinate.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: enlarging the story's layout viewport to set capture bounds
- confidence: sure

## PNG captures lose ordinary image assets from the story
- where: packages/forge/src/shell/storyMarks.ts:100 (captureHost)
- scenario: Export a marked story that shows a photo from a normal image URL to PNG. The clone keeps the URL, and labkit rasterizes the SVG by loading it as an image, where external subresources are disabled. The exported picture omits the photo even though the story displays it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: serialized SVG references external assets
- confidence: sure

## Captures retain password defaults in the exported SVG
- where: packages/forge/src/shell/storyMarks.ts:49 (keepFormState)
- scenario: Export a story with a password input initialized using React's defaultValue or an HTML value attribute. The live value is skipped, but cloneNode already copied the value attribute, so the original password appears in the SVG markup despite the capture's stated omission.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: password attribute inherited from the clone
- confidence: sure

## Reloading a secondary story file can strand its pending index page
- where: packages/forge/src/shell/storyLoads.ts:191 (useStoryLoads)
- scenario: Open a component's index while it is still loading stories from its primary file A and another file B. Reload B before the bundle settles. The original index request now fails its import identity check, but the pending index face is keyed by A's unchanged generation and has no loaded value or fault to clear. With unchanged index entries, it never requests the replacement bundle.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/instrumentCache.ts
- size: function
- cause: bundle reload invalidates all dependencies but pending face watches only the primary file
- confidence: sure

## Adding or removing a secondary story file can leave an open index page stale
- where: packages/forge/src/shell/useStoryRegistry.ts:75 (useStoryRegistry)
- scenario: Open an index page for a component with stories in primary file A and supplemental file B. Supply an updated index that drops B, leaving A and the synthetic page entry unchanged. Pruning drops B's story state while preserving the page's loaded bundle, so the open page continues showing B's stories. Adding a secondary file has the corresponding omission.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: index-page state ignores changes to its member entries
- confidence: sure

## One story's preparation can indefinitely block unrelated siblings
- where: packages/forge/src/shell/storyLoads.ts:66 (prepareFile)
- scenario: A CSF file exports Basic and Heavy. The configured prepare hook returns immediately for Basic but waits on a slow or stuck resource for Heavy. Opening Basic also prepares Heavy, and nothing is published until the entire loop resolves, so Basic stays blank even if its own preparation already finished.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: all siblings share one preparation completion barrier
- confidence: sure

## A synchronous importer failure escapes the story fault handling
- where: packages/forge/src/shell/storyLoads.ts:124 (useStoryLoads)
- scenario: Supply a lazy importer that checks a manifest before returning its import promise and throws when the manifest has no mapping. For a regular story, request calls it before installing the result handlers, so the exception escapes the pending face's effect instead of becoming that story's import fault.
- evidence: read
- severity: low
- fix:
- size: line
- cause: direct importer call outside the promise chain
- confidence: sure

## Changing the frame setup leaves prepared stories using the previous setup
- where: packages/forge/src/shell/useStoryRegistry.ts:83 (useStoryRegistry)
- scenario: Open a story, then change the workshop's setup parameters or prepare callback while keeping the index the same. The instrument rebuilds with the new setup, but it uses the previously loaded story and never renders the pending face that would request preparation with the new setup.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: loaded stories outlive their preparation inputs
- confidence: sure

## Calling a retained show callback after unmount hangs
- where: packages/forge/src/shell/storyShow.ts:43 (useStoryShow)
- scenario: Keep a trial frame's audit callback, close the trial, then invoke the retained audit. TrialHost's callback awaits show before checking whether the host is still connected. Show enqueues a waiter after the unmount cleanup has drained the queue, and no mounted effect can resolve it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: show can enqueue after teardown
- confidence: sure

## Replacing a canvas can change its position in the capture
- where: packages/forge/src/shell/storyMarks.ts:68 (keepCanvases)
- scenario: A story positions its canvas with `.plot canvas { display: block; margin: 24px auto }`. The live canvas is centered with a top margin. Its serialized replacement keeps width and height, but the rule no longer matches the image, so the bitmap moves and marks remain at their old positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: canvas replacement drops tag-dependent layout styles
- confidence: sure

## Breadcrumbs cannot find the folder represented by a folded gallery
- where: packages/forge/src/shell/tree/folderReveal.ts:21 (rowAt)
- scenario: In a gallery-only project, use two gallery titles such as `ui/Cursors/Gallery` and `ui/Icons/Gallery`. The Gallery view disambiguates the labels and folds the single-gallery groups into rows named Cursors and Icons, retaining the full gallery paths. Clicking the Cursors breadcrumb of a gallery trial asks for `ui/Cursors`, which the lookup cannot find even though the matching row is visible.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: folding preserves the route path but discards the represented folder path
- confidence: sure

## Back cannot undo an in-place swap when the new story already owns the URL
- where: packages/forge/src/shell/useRoute.ts:68 (setRoute)
- scenario: With B named in the URL and still open in one trial, focus another trial showing A and select B in the sidebar. The focused trial swaps to B and the history entry records an in-place swap, but both entries name B and neither records A. Back leaves both trials showing B. When the hashes are identical it also emits no hashchange.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/openStory.ts, packages/forge/src/shell/Workshop.tsx
- size: design
- cause: history entries omit the replaced trial's story and route observation ignores same-hash traversal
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
