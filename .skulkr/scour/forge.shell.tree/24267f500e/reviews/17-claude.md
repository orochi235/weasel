## A story dropped from the index and put back while its file stays never loads: its trial is blank forever
- where: packages/forge/src/shell/storyLoads.ts:91 (requestFile)
- scenario: File F holds A and B, both loaded, so `fileLoads` holds F with sources [A,B]. A new `index` without B arrives (no `reload`): `prune` drops B's loaded story, but F is still in the index so its `FileLoad` stays; A is loaded, so nothing asks for F again. A later `index` holds B again. B's pending instrument calls `request(B)`: module, sources, setup and loader all equal the held `FileLoad`, so `fresh` is false and `publishEach` is not called; the fallback only acts when `outcomes` lacks B, which it does not. Nothing settles B, so it stays on the empty loading face. The same happens when an entry's title, metaId or export changes and changes back with no request between. It should settle B from the held outcomes, or load afresh.
- evidence: read
- severity: medium
- size: function
- cause: joining a held file load assumes its outcomes are still in state, but prune dropped them
- confidence: sure

## An index page never settles when one of its files is imported again after rejecting while another file is still loading
- where: packages/forge/src/shell/storyLoads.ts:62 (requestIndex, `latest`)
- scenario: A component's page reads F1 and F2. F1's import rejects quickly while F2 is still loading. Someone opens a story of F1 in another trial: `importOf` sees the rejected promise and stores a new import in `imports.current`. When F2 lands, the page's `reads.latest()` is false because F1's current import is not the one it read, so it neither settles nor fails. A retry, unlike `reload`, bumps no generation, so nothing asks again and the page stays blank. It should show F2's stories and F1's failure, or be sent back to load.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/storyFileLoads.ts
- size: function
- cause: a retried import invalidates in-flight readers without regenerating them
- confidence: sure

## A framed story whose source changes under the same id keeps its old frame and its old schema
- where: packages/forge/src/shell/storyLoads.ts:199 (prune)
- scenario: `prune` bumps the generation only of changed entries in `asked`, and only in-document faces ever call `request`. An `isolate` story (or any story when no importers are given) whose `file` or `exportName` changes under the same id is in `changed` but never in `asked`, so its generation stands. `useStoryRegistry` then keeps its `readies` entry and answer book, and `FrameView` (keyed by `src`, which is the id, and `generation`) keeps the frame it had. The trial goes on showing the old export with the old controls, where an in-document story loads again.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/useStoryRegistry.ts
- size: line
- cause: regenerate filtered to entries requested in the document
- confidence: likely

## Clicking a component or gallery row throws when the title's files have different meta ids and only some are in the view
- where: packages/forge/src/shell/tree/buildComponents.ts:29 (buildComponents; the same at buildTree.ts:77)
- scenario: Title `ui/Bar` has `Bar.stories.tsx` (meta id `bar`) and `BarGallery.stories.tsx` (tagged `gallery`, no meta id). The workshop's only page for the title is `bar:index`, made by `indexEntries` over the whole index. The sidebar calls `indexEntries` on the subset left after the gallery split and the package filter, so in the Gallery view the primary file is `BarGallery` and the row's page id is `ui-bar:index`. No instrument has that id: clicking the row calls `swapTrial`/`addTrial`, which throw `[labkit] Unknown instrument`, and the row's href names a missing story. Turning off the primary file's package does the same in the other views. The row's library tag shifts with the subset too.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: index pages computed from a filtered index rather than the whole one
- confidence: sure

## The Components view shows an empty folder when labels of one library are widened to different depths
- where: packages/forge/src/shell/tree/buildComponents.ts:131 (componentNodes)
- scenario: One library holds `kit/ui/Icons/Gallery`, `kit/ui/Cursors/Gallery`, `kit/ui/Icons/X` and `kit/lab/Icons/X`. `disambiguate` labels the first `Icons/Gallery` and the third `ui/Icons/X`. The first row creates folder `kit/ui/Icons` at the root. The third then creates `kit/ui` and pushes it to the root, finds `kit/ui/Icons` already in `folders`, and puts `X` in that root-level folder. The sidebar shows an `Icons` folder holding both and a `ui` folder holding nothing, though X's label places it under `ui`.
- evidence: read
- severity: medium
- size: function
- cause: folders keyed by path are reused without regard to where they were attached
- confidence: sure

## A breadcrumb to a folder folded into a gallery fails once that gallery is hoisted to its lone story
- where: packages/forge/src/shell/tree/buildTree.ts:65 (hoistLoneStories)
- scenario: `ui/Cursors/Gallery` and `ui/Icons/Gallery` are galleries, and the Cursors one exports a single story, `Gallery`. `foldGalleries` makes its row `{ label: 'Cursors', path: 'ui/Cursors/Gallery', folded: 'ui/Cursors' }`; `hoistLoneStories` then replaces that with a story node and drops `folded`. Pressing the trial's `Cursors` crumb reveals `ui/Cursors`; `standsFor` compares a story node only by `entry.title`, which is `ui/Cursors/Gallery`, so the row in the Gallery view does not match. The reveal switches to another view holding `ui/Cursors` or its nearest ancestor `ui`, or does nothing. It should scroll to the Cursors row, as it does for a gallery with two stories.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/folderReveal.ts
- size: function
- cause: `folded` path lost on hoisting
- confidence: sure

## Filtering the gallery list renames rows, since folding runs on the filtered rows
- where: packages/forge/src/shell/tree/buildComponents.ts:168 (componentNodes)
- scenario: Galleries `kit/Icons/Gallery`, `kit/Icons/Demo`, `kit/Cursors/Gallery` and `kit/Cursors/Demo` list as folders `Icons` and `Cursors`, each holding `Gallery` and `Demo`. Filtering by `demo` leaves one gallery in each folder, so `foldGalleries` merges it into the folder's name: the results read `Icons` and `Cursors`, and no row says `Demo`. The reverse happens too: a gallery folded as `Cursors`, matched only through a story name, loses its `index`, is not folded, and lists as `Cursors > Gallery`. A filter should narrow the rows shown, not reshape them.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: folding decided after filtering
- confidence: sure

## The filter box answers `Button/Primary` in the Tree view and nothing in Components or Gallery
- where: packages/forge/src/shell/tree/buildComponents.ts:87 (filterComponents)
- scenario: `filterTree` matches a story on `title/name`, so `button/primary` finds the Primary story of `ui/Button`. `filterComponents` matches `path/library` and the bare story name separately, so the same query in the default Components view reads "No stories match". The two views share one query field, so switching views empties the results.
- evidence: read
- severity: low
- size: line
- cause: two filters match against different strings
- confidence: sure

## The routed story opens another library's folder at the same path as well as its own
- where: packages/forge/src/shell/tree/StoryTree.tsx:29 (isOpen)
- scenario: Libraries A and B, told apart by file path, each open a grouping folder at `ui/Icons` in the Components view. These are separate rows with separate folds, told apart by `scope`. Routing to A's story under `ui/Icons` puts the bare path in `routeAncestors`, and `isOpen` tests only `folder.path`, so B's `ui/Icons` springs open too although the routed story is not in it.
- evidence: read
- severity: low
- size: function
- cause: route ancestors ignore the folder's scope
- confidence: sure

## Dragging a knob can throw out of `history.replaceState` in Safari and take the workshop down
- where: packages/forge/src/shell/useRoute.ts:39 (replaceRouteParams)
- scenario: `KnobSync` calls `replaceRouteParams` in an effect for every config change, so a slider drag writes the URL on each step. Safari throws `SecurityError` once a page calls `replaceState` more than about 100 times within its time window. Nothing here throttles or catches it, so the throw leaves the effect and React unmounts up to the nearest error boundary. A few seconds of steady dragging reaches the limit. The write should be coalesced or the refusal caught, with the last value written later.
- evidence: read
- severity: medium
- size: function
- cause: unthrottled, uncaught history writes
- confidence: likely

## A typed URL restarts the step numbers, so Back past it replays a swap from a different entry
- where: packages/forge/src/shell/useRoute.ts:99 (setRoute)
- scenario: On A (step 0) click B: step 1 records A→B. Type `#/C` in the address bar: that entry has no forge state. Click D: `readRouteEntry()` is null, so C is stamped step 0 and D becomes step 1, overwriting `swapsAt[1]` with C→D. Press Back to C: C→D is undone, correctly. Press Back to B, whose entry is also step 1: `swapsCrossed` reads this as a forward move 0→1 and redoes C→D in the trial instead of moving toward B. The route then opens B in the focused trial, so with two trials open the original one can be left on D while the other loses its story. The `swaps` counts `crossesInPlace` compares restart the same way.
- evidence: read
- severity: medium
- size: function
- cause: step 0 assumed for an unstamped entry mid-session, so step numbers are not unique
- confidence: sure

## The slot of every swapped trial that is later closed is kept for the session
- where: packages/forge/src/shell/useRoute.ts:132 (slots)
- scenario: `swapFollowing` and `swapInPlace` add an entry to the module-level `slots` map per trial, and only another swap of that same trial removes it. Closing a trial removes nothing, so opening, swapping and closing trials grows the map without bound, and it outlives an unmounted `Workshop`.
- evidence: read
- severity: low
- size: function
- cause: no removal when a trial closes
- confidence: sure

## In a right-to-left story that scrolls sideways, marks are placed from the wrong edge and the capture cuts content off
- where: packages/forge/src/shell/storyMarks.ts:36 (storyBox) and 73 (captureHost)
- scenario: The story's scroller is `direction: rtl` (a page or host with `dir="rtl"`) and its content is wider than the host. `scrollLeft` is then 0 at the right edge and negative to the left of it, so `shown.x` is 0 or negative where the window's offset from the content's left edge is `scrollWidth - clientWidth + scrollLeft`. The capture lays the copy at x = 0 with its overflow spilling left, outside the `foreignObject` that starts at 0, so everything past the host's width is lost and the right part of the picture is blank. Marks land over the wrong content.
- evidence: read
- severity: medium
- size: function
- cause: scrollLeft taken as an offset from the left edge
- confidence: likely

## A capture draws every scrolled element inside the story back at its top
- where: packages/forge/src/shell/storyMarks.ts:61 (captureHost)
- scenario: A story holds a list, table or code pane with its own `overflow: auto`, scrolled down. `captureHost` serializes a clone, and neither `copyCapture` nor `keepLive` carries `scrollTop`/`scrollLeft`, which markup cannot hold. The export shows the list at its first row while the marks drawn on the visible rows stay where they were, so they circle the wrong content. Only the outer `.fg-story__scroll` is accounted for.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/captureShadow.ts, packages/forge/src/shell/captureLive.ts, packages/forge/src/shell/storyMarks.ts
- size: function
- cause: inner scroll offsets are live state the copy drops
- confidence: sure

## With the story scrolled, an open dialog or popover is captured at the top of the content, away from its marks
- where: packages/forge/src/shell/storyMarks.ts:73 (captureHost)
- scenario: Overlays portal to the host outside the scroller, so they hold still while the story scrolls (`StoryContent` in TrialHost.tsx). Scroll a tall story by 450px, open a Dialog and mark it. Marks are in content coordinates, so the mark is at y = 450 + its place on the host. The capture unscrolls the content but lays the host at the content's origin, so the dialog is drawn 450px above its mark, over content it was not covering. The host's children beside the scroller should be offset by `shown.x`/`shown.y`.
- evidence: read
- severity: medium
- size: function
- cause: host-anchored overlays not moved to the shown window
- confidence: likely

## Where scrollbars take up space, a scrolled story's capture lays out wider than the live story
- where: packages/forge/src/shell/storyMarks.ts:74 (captureHost)
- scenario: With classic scrollbars (Windows, Linux, or macOS set to always show them) a scrolling story lays out in the scroller's `clientWidth`, the host's width less about 15px. The copy's scroller is given `overflow: visible`, so it has no scrollbar and lays out at the host's full width. Text wraps differently and centered or percentage-sized content shifts, so marks no longer sit on what they were drawn over, though the comment there promises the same layout as live.
- evidence: read
- severity: low
- size: line
- cause: scrollbar gutter not reserved in the copy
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

<!-- done: 16 findings, files read: 15 -->
