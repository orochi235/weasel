## A story's picture loses the font, line height and `box-sizing` the story gets from the lab, so it lays out differently from the live story
- where: packages/forge/src/shell/storyMarks.ts:54 (captureHost)
- scenario: a live story host sits inside labkit's `.lk-root`, which sets `font-family`, `font-size`, `font-weight` and `line-height: 1.4`, and `.lk-root *, ::before, ::after { box-sizing: border-box }` (packages/labkit/src/theme/base.less:9-19). `.fg-story` sets none of these itself. The capture root is a bare `<div data-fg-capture>` that restates only custom properties. A story rendering `<div style="width:200px;padding:20px">text</div>` is 200px wide in the UI font when live; exported, it is 240px wide in the browser's default serif at 16px. Text wraps elsewhere, and the marks, placed against the live layout, point at the wrong things. Properties inherited from `html`/`body` (including `dir` and `lang`) are lost the same way. The capture should restate the host's inherited properties and keep the `.lk-root` descendant rule matching.
- evidence: read
- severity: high
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: only custom properties are carried over the lost ancestors
- confidence: sure

## A row's index page id is computed from the filtered index, so it can name a page that does not exist
- where: packages/forge/src/shell/tree/buildComponents.ts:29 (buildComponents; the same in buildTree.ts:87, both fed by keptOf in sidebarViews.ts:38)
- scenario: two files share the title `ui/Bar`: `Bar.stories.tsx`, whose meta has `id: 'bar-main'`, and `BarGallery.stories.tsx`, tagged `gallery` with no meta id. The workshop builds instruments from the whole index, where the primary file `Bar.stories.tsx` gives the page id `bar-main:index`. The sidebar calls `indexEntries` on the gallery subset alone (or on the index less a hidden package), where the primary file is missing, and gets `ui-bar:index`. Clicking that row calls `swapTrial` with an unknown instrument, which throws `[labkit] Unknown instrument`, so nothing opens; the row's href opened in a new tab says "No story ui-bar:index". The row is also never marked current. Page ids should come from the full index.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts, packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/sidebarViews.ts
- size: function
- cause: page identity derived after filtering
- confidence: sure

## History step numbers restart at 0 after an entry forge did not write, so Back replays the wrong swap forward
- where: packages/forge/src/shell/useRoute.ts:98 (setRoute, `readRouteEntry() ?? { step: 0, … }`)
- scenario: trial T1 shows A. Click B in place (step 1, swap A→B). Follow a plain `#/c` link or type the hash (an entry with no state); C opens in T1. Click D: the C entry is stamped step 0, D becomes step 1, and `swapsAt(1)` is overwritten with C→D. Press Back to C, then Back to B, whose entry still says step 1. The move goes from step 0 to step 1, so `swapsCrossed` reads it as forward and redoes C→D in T1. B then opens in whichever trial is focused: with another trial focused, that trial loses its story and T1 is left on D. `crossesInPlace` also compares `step` and `swaps` across the restarted numbering. New steps should continue from the highest number the session has used.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: function
- cause: step counter restarts when the current entry has no state
- confidence: sure

## An index page loads forever when one of its files failed and is imported again before the page settles
- where: packages/forge/src/shell/storyLoads.ts:58 (requestIndex, `latest`)
- scenario: a component's index page reads two files. File 1's import rejects at once and file 2 is slow (or a story's `prepare` is). Before the page settles, the user Shift-clicks a story of file 1 into another trial. `importOf` sees the rejected promise and stores a new import for file 1. When the page's bundle lands, `reads.latest()` compares file 1's old promise with the new one and answers false, so the bundle is neither settled nor failed. Nothing bumps the page's generation, so its mounted face never asks again and the trial stays blank with no error. The page should settle, or be asked for again when a file it read is imported again.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: retrying a rejected import invalidates in-flight readers without sending them back
- confidence: sure

## After a failed import succeeds on a retry, the file's stories keep showing the old fault
- where: packages/forge/src/shell/storyLoads.ts:136 (importOf, the `rejected` retry)
- scenario: a story file's import fails once (a network drop). `fail(ids)` faults every story of the file. A face with a fault never calls `load`, so the retry `importOf` promises is not reached from any of those stories, even on closing and reopening them. Opening the component's index page does import the file again and shows the stories working, but `requestIndex` settles only the page, so each story opened on its own still shows the import error until the file is edited or the page reloaded.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyLoads.ts, packages/forge/src/shell/documentInstrument.tsx
- size: function
- cause: a fault is never cleared by a later successful import of its file
- confidence: likely

## A folded gallery hoisted to its one story forgets the folder it stands for, so its breadcrumb reveals the wrong row
- where: packages/forge/src/shell/tree/buildTree.ts:71 (hoistLoneStories)
- scenario: the galleries `ui/Cursors/Gallery` and `ui/Icons/Gallery`, the first exporting one story named `Gallery`. `foldGalleries` turns the first into a row labelled `Cursors` with `folded: 'ui/Cursors'`. `hoistLoneStories` then replaces it with a story node (the name restates the title) and drops `folded`. Clicking the `Cursors` step of that story's breadcrumb asks for `ui/Cursors`, but `standsFor` compares a story only with its title `ui/Cursors/Gallery`, so the row is missed. The reveal falls back to `ui`, usually switching the sidebar to the Tree view. With two stories in the gallery the same click finds the `Cursors` row.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildTree.ts, packages/forge/src/shell/tree/folderReveal.ts
- size: line
- cause: `folded` dropped on hoist
- confidence: sure

## The Components view leaves an empty folder when rows sharing a folder have labels widened to different depths
- where: packages/forge/src/shell/tree/buildComponents.ts:138 (componentNodes)
- scenario: one library holds `ui/x/Icons/Gallery`, `ui/Cursors/Gallery`, `ui/x/Icons/Menu` and `ui/y/Icons/Menu`. The labels become `Icons/Gallery`, `Cursors/Gallery`, `x/Icons/Menu` and `y/Icons/Menu`. `Icons/Gallery` comes first and puts the folder for path `ui/x/Icons` at the root. For `x/Icons/Menu`, a folder `x` is made at the root, then `ui/x/Icons` is found already made, so `Menu` goes into the root `Icons`. The sidebar shows an `x` folder with nothing in it, and `Menu` sits under a bare `Icons`, which no longer says which `Icons` it is.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/tree/buildComponents.ts
- size: function
- cause: folders looked up by full path wherever they were first attached
- confidence: sure

## In a right-to-left story host, marks and pictures use a negative scroll offset as the content position
- where: packages/forge/src/shell/storyMarks.ts:36 (storyBox)
- scenario: the host's scroller is right-to-left (`dir="rtl"` on the page or on the host) and its content is 1000px wide in a 400px host. `scrollLeft` is 0 at the right edge and runs to -600, so `shown.x` is 0 when the part on show starts at content x 600, and -600 when it starts at 0. Marks are placed 600px away from what they were drawn over relative to the content box. In `captureHost`, the unscrolled right-to-left content spills to the left of the host copy, past x = 0 of the SVG, and is cut off. The offset should be measured from the content's left edge.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyMarks.ts
- size: function
- cause: `scrollLeft` read as a left offset in right-to-left
- confidence: sure

## A story's picture applies stylesheets whose `media` does not match
- where: packages/forge/src/shell/storyMarks.ts:13 (documentCss)
- scenario: the page has `<link rel="stylesheet" media="print" href="print.css">` or `<style media="(prefers-color-scheme: dark)">`. `sheetsOf` filters only on `disabled`, and `documentCss` joins every sheet's rules into one `<style>` without the sheet's media list. The exported picture is drawn with the print or dark rules that the live story does not have. Each sheet's rules need wrapping in `@media <sheet.media.mediaText>` when it has one.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts
- size: line
- cause: sheet-level media dropped when flattening
- confidence: sure

## A story's picture loses every rule that arrives through `@import`
- where: packages/forge/src/shell/storyMarks.ts:15 (documentCss)
- scenario: a stylesheet in the document contains `@import url('theme.css');`. `documentCss` writes the import rule's own text, which an SVG drawn as an image cannot fetch, and which is ignored anyway once it follows other rules. The imported sheet is readable at `rule.styleSheet.cssRules`, and the CSS variable scan in `cssVarUse.ts` does follow it. The live story has the imported styles and the picture does not.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/storyMarks.ts, packages/forge/src/shell/captureLive.ts
- size: function
- cause: import rules serialized instead of followed
- confidence: sure

## The tables of trial slots and recorded swaps are never cleared
- where: packages/forge/src/shell/useRoute.ts:128 (swapsAt, slots)
- scenario: each trial whose story was ever swapped keeps an entry in the module-level `slots` after it closes, since only `swapFollowing` deletes one, and only to move it. `swapsAt` keeps the records of history steps the browser has dropped until that exact number is written again. Both outlive the `Workshop` that filled them: one unmounted and mounted again in the same page, or a second one, reads the first one's swap records by step number. The records should belong to the workshop and be dropped with their trials.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/Workshop.tsx
- size: design
- cause: module-level state with no teardown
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

<!-- done: 11 findings, files read: 15 -->
