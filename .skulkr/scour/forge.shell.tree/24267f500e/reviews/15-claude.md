## A story that leaves the index and comes back never loads again: its file's finished load is joined but never republished
- where: packages/forge/src/shell/storyLoads.ts:96 (requestFile)
- scenario: Index `[A, B]`, both in one file; A is requested and both settle. The index becomes `[A]` (B filtered out), then `[A, B]` again, with no request for that file while it was `[A]` and no `reload`. `prune` drops B from `loaded`, but the layout effect keeps `fileLoads` for the file because A still names it. Requesting B now finds the same module, `sources`, setup and loader, so `fresh` is false and `publishEach` is skipped. The following `.then` only handles entries missing from the outcomes. B is never settled or faulted: its trial stays on the blank loading face forever. The same happens when an entry's export (same id) changes and changes back between requests. It should settle B from the outcomes already held.
- evidence: read
- severity: medium
- size: function
- cause: a joined load assumes its earlier publication still stands, though prune dropped it
- confidence: sure

## An index page in flight is discarded for good when another request re-imports one of its failed files
- where: packages/forge/src/shell/storyLoads.ts:65 (requestIndex) with importOf at :139
- scenario: A component has stories in F1 and F2. Its index page is requested; F1's import rejects at once while F2's is still loading. A story in F1 is then opened, and `importOf` replaces the rejected F1 promise with a new one. When F2 lands, the page's `reads.latest()` compares its old F1 promise with the new one, finds them different, and neither settles nor fails. Unlike `reload`, this replacement drops nothing and bumps no generation, so the mounted face never asks again: the page stays blank forever. It should publish (listing F1's failure) or be sent back to load.
- evidence: read
- severity: low
- size: function
- cause: retrying a rejected import invalidates in-flight readers without regenerating them
- confidence: sure

## A history entry forge did not write restarts step numbers at 0, so recorded swaps overwrite each other and Back changes the wrong trial
- where: packages/forge/src/shell/useRoute.ts:99 (setRoute; the same default at :91)
- scenario: Trials X (story A) and Y (story Q). A tree click swaps X to B (step 1, `swapsAt[1]` = X: A→B). The user edits or pastes a hash naming L, or follows a story's own `#/…` link, making an entry with null state; X shows L. Focusing Y and clicking D stamps L's entry as step 0 and D's as step 1, replacing `swapsAt[1]` with Y: Q→D. Back to L undoes it correctly (Y shows Q). Back again to B goes from step 0 to B's step 1, which `swapsCrossed` reads as a forward move: it redoes Y: Q→D, so Y shows D though that swap was undone and the user went further back. X's own swap A→B is lost too, so a later Back to A replays the wrong record. The entry should continue from the last step known in the session rather than from 0 (`swaps` restarts at 0 the same way, which misleads `crossesInPlace`).
- evidence: read
- severity: medium
- size: function
- cause: step and swap counters default to 0 mid-session, so step keys collide
- confidence: sure

## The slots of closed trials are never forgotten
- where: packages/forge/src/shell/useRoute.ts:130 (slots)
- scenario: Every trial that has been swapped holds an entry in the module-level `slots` map. `swapFollowing` moves it to the new id, but nothing removes it when the trial is closed. Shift-clicking a trial open, clicking another story in it, and closing it leaves one entry behind each time, for the life of the page. It also outlives an unmounted `Workshop`, as `swapsAt` does. Closing a trial should drop its slot.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: function
- cause: module-level map with no removal on close
- confidence: sure

## A sidebar row can link to an index page id that does not exist when a package or gallery filter takes out the component's primary file
- where: packages/forge/src/shell/tree/buildComponents.ts:31 (buildComponents); same in packages/forge/src/shell/tree/buildTree.ts:82 (buildTree)
- scenario: `ui/Button` has stories in `Button.stories.tsx` (meta `id: 'btn'`) and in `ButtonShowcase.stories.tsx` (same title, no meta id, tagged `gallery`). The Workshop builds the page from the whole index: `btn:index`. The sidebar splits galleries from the rest (`keptOf`) before calling `indexEntries`, so the Gallery view's row is built from the second file alone and gets `ui-button:index`. No instrument has that id: clicking the row, or following its href, shows "No story ui-button:index". Turning off the package that holds the primary file does the same in Tree and Components. The row's library, tags and Lab badge are computed from the subset too, so they can disagree with the page it opens. Pages should come from the full index.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: index pages derived from the filtered index instead of the whole one
- confidence: sure

## The breadcrumb of a one-story gallery cannot reveal the folder the gallery was folded into
- where: packages/forge/src/shell/tree/buildTree.ts:65 (hoistLoneStories), read by packages/forge/src/shell/tree/folderReveal.ts:14 (standsFor)
- scenario: Galleries `ui/Cursors/Gallery` and `ui/Icons/Gallery`, the first with one story named `Gallery`. `foldGalleries` turns `Cursors > Gallery` into one folder labelled `Cursors` with `folded: 'ui/Cursors'`. `hoistLoneStories` then replaces it with a story row labelled `Cursors`, and a story node has no `folded`, so it is dropped. Clicking `Cursors` in that story's breadcrumb asks for `ui/Cursors`; `standsFor` compares only `entry.title` (`ui/Cursors/Gallery`) and finds nothing. The reveal falls to another view holding `ui/Cursors`, or to the parent `ui`, switching the sidebar away from the Gallery view though the `Cursors` row is there. A gallery with two stories reveals correctly.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/folderReveal.ts
- size: function
- cause: the folded path is lost when a folded gallery is hoisted
- confidence: sure

## Filtering by a story name unfolds a gallery into two nested folders
- where: packages/forge/src/shell/tree/buildComponents.ts:101 (filterComponents), with foldGalleries at packages/forge/src/shell/tree/buildTree.ts:47
- scenario: In the Gallery view `ui/Cursors/Gallery` lists as one row, `Cursors`, with its stories beneath. Typing a story's name, such as `hotspots`, keeps the row without its `index`. `foldGalleries` tells a gallery only by `only.index`, so it no longer folds: the list shows `Cursors > Gallery > Hotspots`. A filter should drop rows, not change the shape and labels of those it keeps.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: whether a folder is a gallery is read from the page link that the filter removes
- confidence: sure

## Sub-pages of a component are sorted by a name their row does not show
- where: packages/forge/src/shell/tree/buildComponents.ts:45 (buildComponents), consumed by componentNodes at :141
- scenario: One library holds `Prefs`, `Prefs/Beta` and `Prefs/Zed/Alpha`, with no `Prefs/Zed` component. Rows are sorted by their label, the last segment: `Alpha`, `Beta`, `Prefs`. `componentNodes` places a nested row by its title relative to its parent, so `Prefs/Zed/Alpha` opens a folder `Zed`, inserted when `Alpha` is reached. Inside `Prefs` the sidebar lists `Zed`, then `Beta`, out of alphabetical order. The Tree view sorts the same folders `Beta`, `Zed`.
- evidence: read
- severity: low
- size: function
- cause: siblings are never sorted by the label they are shown under
- confidence: sure

## A capture gives the whole story a custom property that only one element in it declares
- where: packages/forge/src/shell/storyMarks.ts:52 (captureHost)
- scenario: A story has `.card { --pad-bg: red }` and, outside any card, `.other { background: var(--pad-bg, blue) }`. Live, `.other` is blue. `scanCssVars(doc, undefined, host)` resolves a name the host does not define on the first element under it that does, so it reports `--pad-bg: red`, and `captureHost` writes that on `[data-fg-capture]`. Everything in the picture then inherits it, and `.other` exports red. Any component-local variable read elsewhere with a fallback is affected. Only what the host itself computes should be restated, as the function's comment says.
- evidence: read
- severity: medium
- size: function
- cause: descendant-resolved values are restated on the capture root
- confidence: sure

## A capture loses the text styles its host inherits, such as the page's font
- where: packages/forge/src/shell/storyMarks.ts:61 (captureHost)
- scenario: A workshop whose setup does not style each host's font (no `applyGlobals`) sets `body { font: 14px/1.5 Inter }`. Live, story text inherits it, since `.fg-story` sets only `color` and `background`. In the picture there is no matching `body`, and only custom properties are restated on the capture root, so `font-family`, `font-size`, `line-height`, `letter-spacing`, `direction` and `color-scheme` fall back to the browser's defaults. The export draws the text in the default serif face with different wrapping, so marks no longer sit on what they were drawn over. The inherited properties the host computes should be restated beside the tokens.
- evidence: read
- severity: medium
- size: function
- cause: only custom properties cross into the capture, not inherited ones
- confidence: likely

## A capture applies stylesheets whose media does not match, such as print sheets
- where: packages/forge/src/shell/storyMarks.ts:14 (documentCss)
- scenario: The page has `<link rel="stylesheet" media="print" href="print.css">` or `<style media="print">` holding `button { display: none }`. `sheetsOf` keeps it, since it is not disabled, and `documentCss` copies its rules with no reference to `sheet.media`. They land bare in the picture's `<style>`, so the export hides every button. The rules should be wrapped in `@media <sheet.media.mediaText>`, or left out when it does not match.
- evidence: read
- severity: medium
- size: function
- cause: a sheet's own media list is dropped when its rules are flattened
- confidence: sure

## A capture leaves out the rules of `@import`ed stylesheets
- where: packages/forge/src/shell/storyMarks.ts:15 (documentCss)
- scenario: A document stylesheet starts with `@import url("components.css")`. `documentCss` writes the import rule's own text. In the picture it follows other rules, where `@import` is invalid, and an SVG drawn as an image fetches nothing in any case, so every rule in `components.css` is missing and the export is unstyled. `walkRules` and `walk` in the frame's variable scan do follow `rule.styleSheet` into the imported sheet; this path should too, keeping the import's media and layer.
- evidence: read
- severity: low
- size: function
- cause: import rules are serialized instead of expanded
- confidence: sure

## A capture evaluates `@media` size queries against the picture, not the window
- where: packages/forge/src/shell/storyMarks.ts:14 (documentCss)
- scenario: A 400px-wide trial in a 1600px window shows a story with `@media (max-width: 600px) { .nav { display: none } }`. Live, the query reads the window and `.nav` shows. The rule is copied verbatim into an SVG drawn as an image, whose viewport is the SVG's own 400px width, so the query matches and the export hides `.nav`. Height queries change the same way with the length of the scrolled content. The capture should resolve media conditions against the live window before copying the rules.
- evidence: read
- severity: medium
- size: function
- cause: media rules are copied unresolved into a document with another viewport
- confidence: likely

## A right-to-left story scroller reports a negative content offset
- where: packages/forge/src/shell/storyMarks.ts:36 (storyBox)
- scenario: The page or the host is `dir="rtl"` and the story is wider than its trial. An RTL scroller's `scrollLeft` is 0 at its right end and negative toward the left. `storyBox` passes it straight through as `shown.x`, so at rest the host is said to show the content's left edge when it shows the right one, and scrolled it reports an offset outside the content. Marks are drawn displaced by the overflow width. `x` should be `scrollLeft + scrollWidth - clientWidth` for an RTL scroller. The capture has the matching fault: the unscrolled copy spills left of the `foreignObject`'s origin.
- evidence: read
- severity: low
- size: function
- cause: scrollLeft assumed to be measured from the left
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

<!-- done: 14 findings, files read: 15 -->
