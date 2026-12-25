# Findings: forge.shell.tree

## A capture declares a descendant's own custom property on the capture root, so every other element's `var(--x, fallback)` changes
- where: packages/forge/src/shell/storyMarks.ts:52 (captureHost)
- scenario: a story has `.card { border-color: var(--card-accent, gray) }` and one `.card--danger { --card-accent: red }`. `scanCssVars(doc, undefined, host)` resolves a name the host does not have on the first element under it that declares one, so it answers `--card-accent: red`. `captureHost` writes that into `[data-fg-capture]{…}`, which every element inherits, so the exported picture draws every card red where the live story draws one. It should restate only what the host itself computes, as its doc comment says ("as they resolve on the host").
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: descendant fallback of scanCssVars reused as the host's values
- confidence: sure

## A capture loses everything the story inherits or is matched by through its ancestors except custom properties
- where: packages/forge/src/shell/storyMarks.ts:47 (captureHost)
- scenario: live, a story sits under labkit's `.lk-root`, which sets `font-family`, `font-size`, `font-weight`, `line-height: 1.4` and `.lk-root * { box-sizing: border-box }` (packages/labkit/src/theme/base.less:9), and under whatever the project's own `body` rule sets. The capture root is a bare `<div data-fg-capture>` and only custom properties are restated on it. In a project whose `applyGlobals` does not itself set the font on the host, story text that inherits its font exports in the browser's default 16px serif at normal line height, and padded boxes grow since `box-sizing` falls back to `content-box`. Even with a font set, size, line height and box sizing are lost, so text rewraps and the marks no longer sit on what they were drawn over. The host's inherited properties should be restated along with its tokens.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: only custom properties restated at the capture root
- confidence: sure

## A capture applies a stylesheet's rules without the sheet's own `media`
- where: packages/forge/src/shell/storyMarks.ts:14 (documentCss)
- scenario: the document has `<link rel="stylesheet" media="print" href="print.css">` or `<style media="(max-width: 600px)">`. `sheetsOf` drops only disabled sheets, and `documentCss` joins each sheet's rules bare, so the print or narrow-screen rules apply unconditionally in the exported picture though they do not apply live. Each sheet's text should be wrapped in `@media <sheet.media.mediaText>` when that is not empty.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: sheet-level media condition dropped
- confidence: sure

## A capture drops every rule that arrives through `@import`
- where: packages/forge/src/shell/storyMarks.ts:14 (documentCss)
- scenario: a story or theme sheet holds `@import url("/theme.css");` that the browser loaded at run time. `documentCss` emits the `@import` rule's own text. Joined after other sheets it is invalid there, and an SVG drawn as an image loads nothing external anyway, so the imported rules are missing from the export. `scanCssVars` and `usedCssVars` both walk into `rule.styleSheet` for the same document, so the two disagree on what the document's CSS is.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: imported sheets not walked
- confidence: sure

## With classic scrollbars, a capture lays a scrolled story out wider than it is live, so its marks miss
- where: packages/forge/src/shell/storyMarks.ts:77 (captureHost)
- scenario: Windows, Linux, or macOS with a mouse: a 400 px wide host whose story is 1200 px tall has a vertical scrollbar about 15 px wide, so live content lays out 385 px wide. The copy gives the host its `offsetWidth` (400) and the scroller `overflow: visible`, which takes no scrollbar gutter, so the content lays out at 400 px. Centered content moves by half the bar and text wraps elsewhere, while the marks were placed on the 385 px layout. The code's comment claims the cells lay out "as they do live, at the offsets the marks were placed at". The copied scroller needs the live `clientWidth` and `clientHeight` as its content area.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: offset size used where client size is the layout size
- confidence: sure

## A right-to-left scroller's content is measured and captured from the wrong edge
- where: packages/forge/src/shell/storyMarks.ts:37 (storyBox)
- scenario: a host inherits or is given `dir="rtl"` (an `applyGlobals` direction global, or a right-to-left page) and its story is 900 px wide in a 400 px host. A right-to-left scroller starts at `scrollLeft === 0` showing its right end, and goes negative as it scrolls left. `shown.x` is then 0 where the shown part starts at x = 500 of the content, and is negative once scrolled, so marks are placed in the wrong part of the content. In the capture the unscrolled copy spills left of x = 0, outside the `foreignObject`, so the overflowing part of the picture is cut off.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: scrollLeft taken as a left-origin offset in RTL
- confidence: sure

## Step numbers restart at 0 on a typed URL, so Back past it replays the wrong swaps in the wrong direction
- where: packages/forge/src/shell/useRoute.ts:97 (setRoute)
- scenario: click A → B → C → D in one trial (steps 1–3, each recorded in `swapsAt`), type story E's hash in the address bar (an entry with no state), then click F. `setRoute` stamps E's entry `{ step: 0, swaps: 0 }` and F's `step: 1`, and overwrites `swapsAt[1]`, losing the A→B record. Back to E undoes correctly. Back again to D (step 3) looks like a move forward from step 0 to 3, so `swapsCrossed` answers redo for steps 1..3: the trial showing E is redone to F, and `RouteOpener` then has to put D somewhere. The trial showing E is gone by then, so D goes to the focused trial; with two trials open and the other focused, one trial is left on F and the other loses its story to D. `crossesInPlace` also misreads the pair, and a further Back to step 1 replays E→F for what was A→B. An entry forge did not write should continue the session's step count rather than start at 0.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: function
- cause: missing entry state defaults to step 0, colliding with recorded steps
- confidence: sure

## Every knob change calls `history.replaceState` at once, which Safari refuses past its rate limit by throwing
- where: packages/forge/src/shell/useRoute.ts:39 (replaceRouteParams)
- scenario: drag a slider knob of the routed story in Safari for a few seconds. Each config change runs `KnobSync`'s effect, which calls `replaceRouteParams`, which calls `history.replaceState` unthrottled. Safari throws a `SecurityError` after 100 calls within its window, and a throw from an effect with no boundary around `RouteKnobs` takes the workshop down. Chromium ignores calls past its own limit, leaving the URL at an old value if the drag ends while throttled. labkit's `useHashLink` waits 250 ms so that "a drag is one write"; this path has no such wait and no catch.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/RouteKnobs.tsx
- size: function
- cause: unthrottled, uncaught replaceState
- confidence: likely

## Route writes resolve against a `<base>` element
- where: packages/forge/src/shell/useRoute.ts:73 (stamp), also :39 and :89
- scenario: the workshop's page carries `<base href="/assets/">`. `history.replaceState(state, '', '#/ui-button--primary')` resolves the relative URL against the base, so the first stamp or knob write moves the address to `/assets/#/…` (a reload then opens another page), or throws where the base names another origin. `packages/storage/src/urlHashRecords.ts:198` builds an absolute URL for this reason.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts
- size: function
- cause: relative URL handed to the history API
- confidence: sure

## A component's index page id is worked out from the filtered index, so its row can name a page the lab does not have, and clicking it throws
- where: packages/forge/src/shell/tree/buildComponents.ts:31 (buildComponents), and packages/forge/src/shell/tree/buildTree.ts:90 (buildTree)
- scenario: title `ui/Bar` has `Bar.stories.tsx` (primary, meta `id: 'custom-bar'`, its stories tagged `gallery`) and `BarArc.stories.tsx` (no meta id). `useSidebarViews` hands `buildComponents` and `buildTree` only the entries `keptOf` left, and they call `indexEntries` on that subset. In the Components and Tree views the galleries are gone, so the primary file is `BarArc` and the page id is `ui-bar:index`, while Workshop registered `custom-bar:index` from the whole index. Clicking the row calls `lab.swapTrial` with an unknown name, and labkit's `findInstrument` throws `Unknown instrument: "ui-bar:index"`; the row's `href` is a missing route too. Turning off the primary file's package does the same. With no id mismatch, the subset still gives the row a different library tag and Lab badge from its own index page. The pages should come from the full index.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: index pages derived after filtering
- confidence: sure

## The second of two titles that share an index page gets no page in the sidebar
- where: packages/forge/src/shell/tree/buildComponents.ts:31 (buildComponents), and packages/forge/src/shell/tree/buildTree.ts:90 (buildTree)
- scenario: files titled `labkit/Lab` and `Labkit/Lab` share the page `labkit-lab:index`, as `indexEntries` documents ("share the first one's"). Both builders key pages by `page.title`, which is only the first title, so the second component's row has no `index`: clicking it only folds it, it has no link, and its breadcrumb opens nothing. `pageIds` maps both titles to the page and is what the rest of forge goes by.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts
- size: function
- cause: page looked up by its own title rather than through pageIds
- confidence: sure

## Hoisting a folded gallery's lone story drops the folder path it stands for, so its breadcrumb reveals the wrong row
- where: packages/forge/src/shell/tree/buildTree.ts:65 (hoistLoneStories)
- scenario: galleries `ui/Cursors/Gallery` and `ui/Icons/Gallery`, each with one story named `Gallery`. `foldGalleries` makes the first a row `Cursors` with `folded: 'ui/Cursors'`, then `hoistLoneStories` replaces it with a story node carrying only entry, label and tag. The story's breadcrumb is `ui › Cursors › Gallery`; clicking `Cursors` asks for `ui/Cursors`, and `standsFor` compares a story node only with its entry's title, `ui/Cursors/Gallery`. Nothing matches in any view, so the reveal falls back to `ui`: it switches to the Tree view's `ui` folder if there is one, else does nothing, though the `Cursors` row is on screen.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/folderReveal.ts
- size: function
- cause: `folded` lost on hoist
- confidence: sure

## The route opens another package's folder that happens to share a path
- where: packages/forge/src/shell/tree/StoryTree.tsx:31 (isOpen)
- scenario: in the Components view two libraries each open a `ui` folder, one row per library with its own `scope` and fold key. Routing to the `ui` library's `ui/x` puts `ui` in `routeAncestors`, and `isOpen` tests only `folder.path`, so labkit's `ui` folder opens too though the routed story is not in it, and closes again as the route moves on. Stored folds tell the two apart by scope; the route default does not.
- evidence: read
- severity: low
- size: function
- cause: scope ignored in the route-ancestor test
- confidence: sure

## The same filter text finds a story in the Tree view and nothing in the Components and Gallery views
- where: packages/forge/src/shell/tree/buildComponents.ts:93 (filterComponents)
- scenario: type `button/gh` (or `kit/button/ghost`) in the filter. `filterTree` matches the needle against `title/name` and lists `Ghost`. `filterComponents` tests `path/library` and then the bare story name, never `path/name`, so switching to Components says "No stories match". It also matches the invented text `button/ui`, path joined to library, which is no title.
- evidence: read
- severity: low
- size: function
- cause: two match strings for one filter box
- confidence: sure

## A component's sub-pages are listed out of order when one sits more than a level below it
- where: packages/forge/src/shell/tree/buildComponents.ts:138 (componentNodes)
- scenario: titles `ui/Prefs`, `ui/Prefs/Zoo/Alpha` and `ui/Prefs/Beta`. Rows are sorted by their short label (`Alpha`, `Beta`, `Prefs`), but under `Prefs` the first is drawn as folder `Zoo` holding `Alpha`, so the list reads `Zoo`, `Beta`. The list is documented as alphabetical, and the Tree view sorts the same folders by the label they show.
- evidence: read
- severity: low
- size: function
- cause: siblings kept in row-label order after being relabeled
- confidence: sure

## A story whose file failed to import once stays failed, even after the file imports successfully
- where: packages/forge/src/shell/storyLoads.ts:136 (useStoryLoads, importOf and `rejected`)
- scenario: a story's dynamic import fails once (the dev server restarting, a dropped connection). `requestFile` faults every sibling in the file. `importOf` is written so "the next request imports the file again", but a faulted entry's instrument never requests: `StoryLoad` calls `load` only when there is no fault, and nothing clears a fault but a reload of the file, a setup change or an index change. Closing the trial and opening the story again shows the old error. Opening the component's index page does import the file again and shows the story working there, while the story itself still shows the failure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/documentInstrument.tsx
- size: function
- cause: fault never cleared for a new request
- confidence: sure

## A changed function in the setup's parameters does not send stories back to load
- where: packages/forge/src/shell/storyLoads.ts:158 (useStoryLoads)
- scenario: `setup.parameters` is `Record<string, unknown>`, and the hook promises that new `parameters` reload every story asked for. It compares them by `stableStringify`, which leaves out function and symbol members, so replacing `{ format: a }` with `{ format: b }`, or adding a function member, compares equal. Stories already loaded keep the old function while one loaded afterwards gets the new one.
- evidence: read
- severity: low
- size: function
- cause: comparison key drops functions
- confidence: sure

## Files read

- packages/forge/src/shell/storyLoads.ts
- packages/forge/src/shell/storyMarks.ts
- packages/forge/src/shell/storyShow.ts
- packages/forge/src/shell/tree/StoryTree.tsx
- packages/forge/src/shell/tree/buildComponents.ts
- packages/forge/src/shell/tree/buildTree.ts
- packages/forge/src/shell/tree/folderReveal.ts
- packages/forge/src/shell/tree/openStory.ts
- packages/forge/src/shell/tree/sidebarViews.ts
- packages/forge/src/shell/tree/treeRows.tsx
- packages/forge/src/shell/treeReveal.ts
- packages/forge/src/shell/trialFrames.ts
- packages/forge/src/shell/useOverflowing.ts
- packages/forge/src/shell/useRoute.ts
- packages/forge/src/shell/useStoryRegistry.ts

<!-- done: 17 findings, files read: 15 -->
