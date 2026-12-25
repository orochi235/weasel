## A story that leaves the index and comes back never loads again
- where: packages/forge/src/shell/storyLoads.ts:93 (requestFile)
- scenario: `/x.stories.tsx` holds A and B, and both have loaded. The index drops A (`prune([B])`), so `keepOnly` forgets A's loaded story, but the file stays in the index through B, so its `FileLoad` stays in `fileLoads` with `sources` naming A and B. The index then lists A again with the same source and nothing asked for the file in between. Opening A calls `requestFile`: module, sources, setup and load all match, so `fresh` is false and `publishEach` is skipped. The other branch only reports a missing export, so nothing ever settles A: its trial shows the blank loading face forever, with no fault. The same happens when an unopened entry's title, export or metaId changes and changes back, and when A's preparation lands while A is out of the index (`guarded` drops it, and nothing publishes it again). It should publish the held outcome to the entry that asks.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/storyFileLoads.ts
- size: function
- cause: joining a held file load assumes its results are still in state, but prune drops them and keeps the load
- confidence: sure

## The sidebar computes index page ids from the filtered index, so a component's row can open a page that does not exist
- where: packages/forge/src/shell/tree/buildComponents.ts:29 (buildComponents); packages/forge/src/shell/tree/buildTree.ts:81 (buildTree)
- scenario: `indexEntries` runs on what `keptOf` left after the package filter and the gallery split, while Workshop registers instruments from `indexEntries` of the whole index. An index page's id comes from the title's primary file (its `metaId`, else the title). Take title `ui/Bar` with `packages/ui/Bar.stories.tsx` (meta id `bar`) and `packages/lab/BarArc.stories.tsx` (no meta id). The registered page is `bar:index`. Turn the ui package off: the remaining file is now primary, so the row's page is `ui-bar:index`. Clicking the row calls `swapTrial` or `addTrial` with that id, and labkit's `findInstrument` throws `Unknown instrument`; the row's href names a missing story too. The same happens with no filter when the primary file is tagged `gallery` and the other is not. Even where the ids agree, the row's library and Lab badge are taken from the partial set, so they disagree with the page.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: index pages derived from the filtered entries instead of the whole index
- confidence: sure

## A story capture applies a descendant's private custom property to the whole story
- where: packages/forge/src/shell/storyMarks.ts:53 (captureHost)
- scenario: the tokens written on `[data-fg-capture]` come from `scanCssVars(doc, undefined, host)`. For a property the host does not compute, that function falls back to the first descendant that has it (`resolveValues` in frame/cssVars.ts). A story showing `.btn{height:var(--btn-h,32px)}` beside `.btn--lg{--btn-h:48px}` gets `--btn-h: 48px` on the capture root, every button inherits it, the `32px` fallback never applies, and all the buttons export at 48px. Only properties that resolve on the host itself should be restated, as the function's own doc says.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts, packages/forge/src/frame/cssVars.ts
- size: line
- cause: the panel's descendant fallback used where only the host's own values are wanted
- confidence: sure

## History steps restart at 0 after a typed URL, so Back replays the wrong swap
- where: packages/forge/src/shell/useRoute.ts:100 (setRoute)
- scenario: an entry forge did not write has no stamp, and `readRouteEntry() ?? { step: 0, ... }` numbers it 0 although entries with higher steps sit behind it. Trial T1 shows A. Click B (step 1, swap A to B). Type `#/c` in the address bar: T1 opens C. Click D: the typed entry is stamped step 0, D becomes step 1, and `swapsAt` step 1 is overwritten with C to D. Back correctly returns T1 to C. Now focus another trial T2 and press Back again, to B's entry (step 1, from step 0): `swapsCrossed` reads that as a move forward across step 1 and redoes C to D in T1. No trial then shows B or C, so RouteOpener puts B in the focused T2. T1 is left on D and T2 loses its story, where Back should have put B in T1. The same-story branch at line 91 stamps step 0 the same way. The comment on `swapsAt.delete` assumes the step's former entry was dropped from history, which is not so here.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: function
- cause: an unstamped entry is given step 0 instead of a step after the one it followed
- confidence: sure

## A story capture ignores a stylesheet's own media condition
- where: packages/forge/src/shell/storyMarks.ts:14 (documentCss)
- scenario: `documentCss` joins the rules of every enabled sheet, and `sheetsOf` filters only on `disabled`. A sheet's own condition, from `<link rel="stylesheet" media="print">`, `<style media="(max-width: 600px)">` or a constructed sheet's `media`, lives on `sheet.media` and not in its rules, so it is lost. A print sheet that hides navigation or sets black on white then applies unconditionally in the exported picture, though it does not apply to the live story. The rules need wrapping in `@media <sheet.media.mediaText>`, or the sheet skipping when it does not match.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: `sheet.media` never read
- confidence: sure

## Media queries and viewport units in a capture resolve against the story's size, not the window's
- where: packages/forge/src/shell/storyMarks.ts:76 (captureHost)
- scenario: a story rendered in the workshop document answers `@media (min-width: 900px)` and `vw`/`vh` from the browser window. `captureHost` copies those rules verbatim into an SVG sized to the story's content, and drawn as an image that SVG is its own viewport. In a 1440px window, a 400px-wide trial showing a component with a `min-width: 900px` rule lays out wide live and narrow in the export; `50vw` is 720px live and 200px in the picture. The marks were placed over the live layout, so they no longer sit on what they mark. The code already keeps `cqb` right for this reason, but not the viewport.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts, packages/forge/src/shell/captureLive.ts
- size: design
- cause: viewport-dependent CSS copied unresolved into a document with another viewport
- confidence: likely

## An open overlay is drawn in the wrong place when a scrolled story is captured
- where: packages/forge/src/shell/storyMarks.ts:72 (captureHost)
- scenario: a story's popovers, menus and modals portal to the host, outside `.fg-story__scroll` (TrialHost's `StoryContent`), so they are positioned in the host's visible box. The capture un-scrolls the content but leaves the overlays where they are. With the story scrolled down 500px and a menu open under a button at content y 600 (host y 100), the picture draws the button at y 600 and the menu at y 100. A mark drawn on the menu is kept in content coordinates, so it lands at y 600, away from it. The host's children outside the scroller need offsetting by `shown.x` and `shown.y`.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: scroll offset removed from the scroller's content but not added to the overlays beside it
- confidence: likely

## The components view can show an empty folder, with its component filed under another one
- where: packages/forge/src/shell/tree/buildComponents.ts:138 (componentNodes)
- scenario: labels in one directory can be widened to different depths. With `ui/Button/Icons/Sizes`, `ui/Menu/Icons/Sizes`, `ui/Menu/Icons/Glyphs` and `ui/Cursors/Glyphs`, all in library `ui`, the labels are `Button/Icons/Sizes`, `Menu/Icons/Sizes`, `Icons/Glyphs` and `Cursors/Glyphs`. `Icons/Glyphs` sorts before `Menu/Icons/Sizes`, so it opens the folder for path `ui/Menu/Icons` at the root. `Menu/Icons/Sizes` then creates a root `Menu` folder, finds the existing `ui/Menu/Icons` in `folders`, and files `Sizes` there. The sidebar shows an empty `Menu` folder, and `Sizes` sits under a bare `Icons`, losing the word that told it from Button's.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts
- size: function
- cause: folders are shared by path regardless of which parent they were opened under
- confidence: sure

## A component sharing its index page with another title has no page in the sidebar
- where: packages/forge/src/shell/tree/buildComponents.ts:29 (buildComponents); packages/forge/src/shell/tree/buildTree.ts:81 (buildTree)
- scenario: `indexEntries` gives titles whose ids share a prefix (`labkit/Lab` and `Labkit/Lab`, or `ui/Color Field` and `ui/Color-Field`) one page, carrying the first one's title. Both builders look pages up by title, so the second component's row gets no `index`: it has no href, no current mark, and a click only folds it, while the first's opens the page holding both components' stories. `pageIds` answers for both titles, and `loadIndexBundle` and `reload` use it; the sidebar should too.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: page looked up by its title rather than through `pageIds`
- confidence: sure

## One filter query finds a story in Tree and nothing in Components
- where: packages/forge/src/shell/tree/buildComponents.ts:85 (filterComponents)
- scenario: `filterTree` matches a story on `title/name`; `filterComponents` matches `path/library` or the story's name alone. Typing `Button/Primary`, the path the Tree view matches on, lists the story in Tree and says "No stories match" in Components and Gallery. The other way round, a library label such as `@weasel-js/ui`, shown as a badge on the rows, matches in Components and nothing in Tree unless the title happens to hold it. The filter box is one control and keeps its text across a view switch.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: two definitions of what a query matches
- confidence: sure

## Routing to a story opens another package's folder at the same path
- where: packages/forge/src/shell/tree/StoryTree.tsx:30 (isOpen)
- scenario: in the components view two libraries can each open a grouping folder at one path, kept apart by `scope`, and their stored folds are separate (`foldKeyOf`). `isOpen` falls back to `routeAncestors.has(folder.path)`, which ignores the scope, so opening a story in one library's `Icons` folder also opens the other library's `Icons`, which does not hold it. Its doc says a folder is open "when the routed story sits inside it".
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/StoryTree.tsx
- size: function
- cause: route ancestors keyed by path without the scope
- confidence: sure

## Closed trials' swap slots are never released
- where: packages/forge/src/shell/useRoute.ts:133 (slots)
- scenario: `slots` gains an entry for every trial whose story is swapped, and an entry leaves only when that trial is swapped again. Shift-click a story, click another in that trial, close it, and repeat: each closed trial leaves its id and slot in the module-level map for the page's life, across workshop unmounts too.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: function
- cause: module-level map with no removal when a trial closes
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

<!-- done: 12 findings, files read: 15 -->
