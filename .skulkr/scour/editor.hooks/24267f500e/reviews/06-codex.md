## An autosave queued by an unmount can overwrite a newer save after remount
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: Start a slow save A, edit again, and unmount with save B pending. Remount an editor for the same key and flush save C with newer content while A is still running. C enters the session store's queue behind A immediately, whereas B reaches that queue only after A finishes. The store writes A, C, B in that order and leaves the older B on disk. The saves should reach the per-key queue in the order the hook captures them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-hook queue delays submission to the shared per-document queue
- confidence: sure

## Animated page navigation loses the chosen page on the first intermediate frame
- where: packages/editor/src/usePageVisit.ts:102 (usePageVisit)
- scenario: In single paging with an animating view sink, visit a wide, short page below a large page in a vertical run. At the target fit in a square workspace, the letterboxing can show more area of the large neighbor than of the short page. The first animation frame matches neither endpoint and clears the visit, so when the animation lands the neighbor wins `shown` and the settle timer can send the view there. The short page should remain the chosen page at the destination, as it does with a synchronous setter.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: intermediate animation frames treated as cancellation
- confidence: sure

## Widening the workspace can strand a view that was fitted before the resize
- where: packages/editor/src/usePageSettle.ts:99 (useSettledPage)
- scenario: In a horizontal run with top-aligned pages, fit a 100×500 page at the left of a 400×1000 page in a 200×500 workspace. Widen the workspace to 1000×500 while keeping the current view. The extra space exposes enough of the right-hand page to win the overlap test. The resize exception tests the right-hand page against the old workspace, so it misses that the view was fitted to the left-hand page and then refuses to settle because the current zoom is above the right-hand page's fit. The resize should refit the page that was fitted before the resize.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prior fit tracked by dimensions without page identity
- confidence: sure

## Adding fallback pages can put them on a layer the destination scene lacks
- where: packages/editor/src/snapshot.ts:60 (adoptSnapshotPages)
- scenario: Read an empty older snapshot whose only system layer was `art` into an editor whose only layer is now `shapes`, passing both fallback pages and the current `systemLayers` to `nodeSpecsFromSnapshot`. There are no old marks to migrate, but adoption inserts the page run on `art` because it builds from the saved layers. Final validation then rejects the page run that the reader just created. Fallback pages should be created on the destination's layer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: page adoption uses saved layers before destination validation
- confidence: sure

## A data migration can receive undefined where its type promises application data
- where: packages/editor/src/snapshot.ts:104 (nodeSpecsFromSnapshot)
- scenario: Load a paged snapshot using a typed migration such as `(data: { label: string }) => ({ label: data.label.trim() })`. The engine creates page structure with `data: undefined` even in a scene with this data type. The reader calls the migration on those nodes, so the first page run throws and none of the marks load. The migration contract should account for the engine-owned nodes.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: application migration applied unconditionally to page structure
- confidence: sure

## An old session write reports its result through the new target's callback
- where: packages/editor/src/useSessionPersistence.ts:132 (useSessionPersistence)
- scenario: Begin an asynchronous save for one scene or record cache with a callback tied to that document's status. Switch to another target and its callback before the write finishes. Autosave captures the old options, but the forwarding callback dereferences the latest options, so the new document gets the old document's success or failure. If the new target omits the callback, a thrown save error reaches neither the original callback nor the console.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: captured callback forwards through mutable current options
- confidence: sure

## Nonuniform scaling makes the workspace pan too far when a chrome row appears
- where: packages/editor/src/useHoldContentUnderChrome.ts:8 (layoutHeight)
- scenario: Mount the editor and its options strip under a CSS `scale(1, 1.25)` ancestor. Opening a 40 CSS pixel row makes the bounding rect 50 pixels taller, with no change to the horizontal scale. The hook pans 50 workspace pixels where 40 would compensate for the row, leaving a visible jump. The compensation needs the strip's layout height in its own vertical CSS pixels.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertical measurement corrected using horizontal scale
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

<!-- done: 7 findings, files read: 12 -->
