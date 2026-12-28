## An in-flight save delays the leave flush for an unrelated document
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: Switch from a document backed by an asynchronous record cache to a document using default localStorage while the first save is still in flight, then edit the new document and close the tab before its debounce expires. The leave handler captures the second document but never starts its synchronous localStorage write in the leave event because it waits for the first cache. Closing the tab can lose the edit even though the new document's storage is available.
- evidence: read
- severity: medium
- fix: packages/editor/src/useAutosave.ts
- size: function
- cause: one save queue shared across targets
- confidence: sure

## A completed save is reported to the new target's callback
- where: packages/editor/src/useSessionPersistence.ts:132 (useSessionPersistence)
- scenario: A mounted host switches from document A to B, passing an onSaved callback for each document. A has an asynchronous write in flight, or starts one when the target change flushes its pending save. If A's write completes after the switch, the wrapper reads B's callback and reports A's result there. B can show a save failure for an operation it never attempted, and A's callback misses its result.
- evidence: read
- severity: medium
- fix: packages/editor/src/useSessionPersistence.ts
- size: line
- cause: completion callback resolves through the current options
- confidence: sure

## Page migration calls the application data migrator on structural nodes with undefined data
- where: packages/editor/src/snapshot.ts:104 (nodeSpecsFromSnapshot)
- scenario: Load a legacy document with fallback pages and a data migration such as (data: { fill: string }) => ({ ...data, fill: data.fill.trim() }). The page adoption pass creates the run and page nodes with undefined data regardless of TData. The unconditional map calls the migrator with undefined and throws, so even valid content fails to load.
- evidence: read
- severity: medium
- fix: packages/editor/src/snapshot.ts
- size: function
- cause: node data migration ignores the structural node variant
- confidence: sure

## Next Page can select the same destination twice during an animated visit
- where: packages/editor/src/usePageVisit.ts:102 (usePageVisit)
- scenario: With three pages and an animated ViewSink, press Next from the first page and press it again after the animation's first intermediate frame while the viewport still mostly shows the first page. The intermediate view matches neither endpoint, so the visit is cleared and usePages.step again starts from the first page. The second command targets page two again instead of advancing from the explicit visit to page three.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePageVisit.ts, packages/editor/src/usePages.ts
- size: design
- cause: intermediate animation frames are treated as abandoned visits
- confidence: sure

## Single-page settling can center the view on a hidden page
- where: packages/editor/src/usePageSettle.ts:99 (useSettledPage)
- scenario: Use single-page mode with three same-size pages and hide the middle page. Pan at fit zoom until the middle page's empty area fills the viewport, then release. Settling ranks the hidden page's rectangle alongside the visible pages and centers on blank space. The same usePages instance skips the hidden page when stepping.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePages.ts, packages/editor/src/usePageSettle.ts
- size: function
- cause: settle candidates ignore page visibility
- confidence: sure

## Legacy page adoption reports one skipped derive function twice
- where: packages/editor/src/snapshot.ts:103 (nodeSpecsFromSnapshot)
- scenario: Load a pre-page-node snapshot containing a group with dependsOn set to 'children' and an unregistered derivePoseKey, using onSkip to count or report missing integrations. Adoption reports the skip while constructing its temporary scene. The stand-in serializes the same key back out, so the second pass reports the same node, field and key again. A snapshot with page nodes already present reports it once.
- evidence: read
- severity: low
- fix: packages/editor/src/snapshot.ts
- size: line
- cause: both deserialization passes publish skip events
- confidence: sure

## Autosave retains every intermediate document while storage is stalled
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: Edit a large document using a RecordCache whose asynchronous write is slow or stalled. Each edit separated by the debounce interval calls write, captures a complete scene and history, and appends a closure retaining both to the promise chain. Continued edits can retain arbitrarily many full snapshots, and on recovery the newest save must wait for every stale intermediate version to be written.
- evidence: read
- severity: medium
- fix: packages/editor/src/useAutosave.ts
- size: design
- cause: debounce ends before the queue and the queue never coalesces
- confidence: sure

## Chrome compensation uses the horizontal scale to measure vertical growth
- where: packages/editor/src/useHoldContentUnderChrome.ts:8 (layoutHeight)
- scenario: Embed an editor under a CSS transform that scales its height and width differently, such as scale(1, 0.8), and show a 40 CSS pixel row above the workspace. The bounding rect grows by 32 pixels, and the horizontal scale correction leaves that number at 32. The hook compensates by 32 layout pixels even though the workspace moved by 40 layout pixels, so the content visibly shifts.
- evidence: read
- severity: low
- fix: packages/editor/src/useHoldContentUnderChrome.ts
- size: function
- cause: width ratio is used for both transform axes
- confidence: sure

## Files read

packages/editor/src/snapshot.ts
packages/editor/src/useAutosave.ts
packages/editor/src/useDocClipboard.ts
packages/editor/src/useEditorRulers.ts
packages/editor/src/useHoldContentUnderChrome.ts
packages/editor/src/useMachineFontOutlines.ts
packages/editor/src/usePageFit.ts
packages/editor/src/usePageGrid.ts
packages/editor/src/usePageSettle.ts
packages/editor/src/usePageVisit.ts
packages/editor/src/usePages.ts
packages/editor/src/useSessionPersistence.ts

<!-- done: 8 findings, files read: 12 -->
