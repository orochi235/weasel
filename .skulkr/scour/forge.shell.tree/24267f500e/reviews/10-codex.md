## Removing a pending story can put its loaded state back
- where: packages/forge/src/shell/storyLoads.ts:173 (useStoryLoads)
- scenario: Open a story with a slow prepare, then remove that export from the index while keeping another export from the same file. Prune keeps both file caches. If no replacement load starts before the old one settles, it writes the deleted story back into loaded. A later re-add of that id can show the old result without loading it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending loads are invalidated by file identity only
- confidence: sure

## A pending index page can publish a stale bundle
- where: packages/forge/src/shell/storyLoads.ts:157 (useStoryLoads)
- scenario: Open a component index while its story preparation is pending, then remove one of its stories while leaving the file in the index. The old bundle can still publish the removed story because its import promise remains current. If a request with the new entries has already completed, the old request can also overwrite that newer result.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: index settlement checks import identity without checking request or index identity
- confidence: sure

## Reload generations retain removed file paths
- where: packages/forge/src/shell/storyLoads.ts:206 (useStoryLoads)
- scenario: In a long-running workshop, repeatedly edit and then rename or delete a story file. Each edited path gets a generations entry and prune removes the other caches for the deleted path. The generations map keeps growing with paths the index no longer contains.
- evidence: read
- severity: low
- fix:
- size: line
- cause: generations omitted from prune
- confidence: sure

## A password supplied in markup survives story capture
- where: packages/forge/src/shell/storyMarks.ts:50 (keepFormState)
- scenario: Capture a story with a password field rendered with a default value, or a field whose type changes to password while retaining its value attribute. The deep clone carries that attribute and the serializer writes it in clear text despite the capture's stated omission of password values.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: skips copying the live value but leaves the cloned attribute
- confidence: sure

## Capturing within a painted-frame callback can run before the story paints
- where: packages/forge/src/shell/storyShow.ts:12 (afterPaint)
- scenario: Request a capture of an offscreen canvas story whose initial drawing is scheduled for its first animation frame. The waiter runs in an animation-frame callback, before the browser paints. If the story schedules its drawing after Forge registers its callback, the capture can read a blank canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: animation-frame callback treated as a completed paint
- confidence: likely

## A breadcrumb misses a gallery row that displays the requested folder
- where: packages/forge/src/shell/tree/folderReveal.ts:21 (rowAt)
- scenario: In a gallery-only project with same-package titles ui/Cursors/Gallery and ui/Icons/Gallery, the sidebar displays folded Cursors and Icons rows. Click the Cursors crumb in the first gallery. Its visible row still has the path ui/Cursors/Gallery, so lookup fails for ui/Cursors and cannot scroll to or open the row that displays Cursors.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: gallery folding discards the displayed folder's lookup path
- confidence: sure

## The Components package badge can disagree with the index page
- where: packages/forge/src/shell/tree/buildComponents.ts:36 (buildComponents)
- scenario: Give ui/Button stories in two files from different configured packages, and put the helper file before Button.stories.tsx in the index. The sidebar badges and searches the component under the helper's package. Opening its index shows the package of Button.stories.tsx, which Forge chose as the primary file.
- evidence: read
- severity: low
- fix:
- size: line
- cause: library taken from the first story instead of the primary file
- confidence: sure

## Replacing a frame with the same sender lets the old disconnect remove it
- where: packages/forge/src/shell/trialFrames.ts:58 (createTrialFrames)
- scenario: Connect a trial using a stable send callback, reconnect with the same sender and a new audit callback, then invoke the first disconnect. It deletes the replacement, so the trial chrome loses access to its connected frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: connection identity inferred from a reusable callback
- confidence: sure

## Overflow changes within a fixed-size wrapper can leave the scroller unfocusable
- where: packages/forge/src/shell/useOverflowing.ts:13 (useOverflowing)
- scenario: In a fixed-size story wrapper, expand a descendant or append a child that extends past the wrapper's bottom. The outer scroller's scrollHeight grows while its own box and its direct child's box stay the same. Neither resize observer fires and the mutation observer only watches immediate children, so StoryScroller can keep omitting its keyboard tab stop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll extent can change without a box resize or immediate child mutation
- confidence: sure

## A story moved to another file keeps the old file's loaded content
- where: packages/forge/src/shell/useStoryRegistry.ts:73 (useStoryRegistry)
- scenario: Update a live workshop's index so a loaded story keeps its id but is supplied by another file, as when moving stories between files under a fixed meta id. The registry notices the id/file change but keeps loaded state and faults by id. The rebuilt instrument uses the old story or old error, and a reload event for the old file no longer matches the entry.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: source change detection followed by id-only retention
- confidence: sure

## A loaded component index stays stale when a new story file joins it
- where: packages/forge/src/shell/useStoryRegistry.ts:73 (useStoryRegistry)
- scenario: Keep a component index open and add a second file with another story for that title. The primary file and index page id stay the same. Prune keeps the old loaded bundle and no pending instrument requests a fresh bundle, so the sidebar lists the new story but the open index page omits it unless another reload invalidates the page.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: loaded pages have no membership-based invalidation
- confidence: sure

## Capturing a scrollable index resizes its viewport-relative story cells
- where: packages/forge/src/shell/storyMarks.ts:98 (captureHost)
- scenario: Capture an index with several fullscreen cells. Each cell uses 100cqb of the live trial host, so the combined content is several trial heights tall. Capture sets the cloned size container to that combined height, making each cell as tall as the whole capture and clipping later cells. Existing marks also no longer align with the captured cells.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: expanding the capture changes the size container that controls layout
- confidence: sure

## History jumps miss swaps between the two endpoint entries
- where: packages/forge/src/shell/useRoute.ts:45 (crossesInPlace)
- scenario: Use a browser history menu to jump from step 3, entered without a swap, to step 0, with an in-place swap at step 2. The backward test consults only step 3 and reports that no swap was crossed, so the route opener takes its focused-trial fallback.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Workshop.tsx
- size: design
- cause: history metadata describes only the incoming edge of each endpoint
- confidence: sure

## Revealing a shared breadcrumb can scroll to the other package's folder
- where: packages/forge/src/shell/tree/StoryTree.tsx:135 (reveal)
- scenario: In Components, let different packages each create a visible ui grouping row, for example ui/X and X in one package and ui/Gallery and Gallery in the other. Click the ui crumb in a story under the second ui row. Both folders match the same path, so reveal opens and scrolls to the first folder in traversal order regardless of the story's package.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/folderReveal.ts, packages/forge/src/shell/treeReveal.ts, packages/forge/src/shell/Crumbs.tsx
- size: design
- cause: breadcrumb reveal drops the package scope that distinguishes rows
- confidence: sure

## A capture awaiting a story swap can capture the replacement story
- where: packages/forge/src/shell/storyMarks.ts:134 (storyMarks)
- scenario: Start an export while a story's capture request is waiting for its fonts or frame, then swap the trial to another story. The old host's waiter resolves during teardown, while the trial ref can already point to the replacement host. Export reads that host and can put the old story's marks over the new story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture rereads the trial's host after awaiting a different host
- confidence: sure

## Story captures drop images loaded through ordinary URLs
- where: packages/forge/src/shell/storyMarks.ts:100 (captureHost)
- scenario: Capture a story that renders an img with a normal same-origin source URL. Capture serializes the img URL inside the SVG without embedding its bytes. When the annotation exporter rasterizes the SVG as an image, the browser does not load its external image resources and the picture is missing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: serialized capture depends on external resources in SVG image mode
- confidence: sure

## A canvas with padding or a border grows in the capture
- where: packages/forge/src/shell/storyMarks.ts:71 (keepCanvases)
- scenario: Capture a content-box canvas with inline width 200px and a 2px border. Its offsetWidth is 204px. The replacement img keeps the inline border and gets a 204px content width, so its box becomes 208px and its bitmap is stretched relative to the original.
- evidence: read
- severity: low
- fix:
- size: line
- cause: border-box measurements assigned as content-box sizes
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

<!-- done: 17 findings, files read: 15 -->
