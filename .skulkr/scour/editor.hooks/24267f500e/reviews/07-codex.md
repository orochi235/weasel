## Leaving the page can strand one document's autosave behind another document's write
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: A host uses the documented target option to switch documents while an asynchronous RecordCache write for the old document is pending. Edit the new document and close the tab. The leave handler captures the new entries but cannot even start their write until the unrelated old write finishes. The store's own serialization is per primary key, so independent keys could start immediately.
- evidence: read
- severity: medium
- size: design
- cause: leave flush shares the deferred save queue
- confidence: sure

## A slow store lets autosave retain every intermediate document
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: Keep editing a document with pauses longer than the debounce while its storage write is stalled. Each timer encodes a complete new document and history and appends a promise capturing them. Memory and the lag before the current version reaches storage grow with each pause, although only the newest waiting save for that target needs to survive.
- evidence: read
- severity: medium
- size: function
- cause: unbounded queue of superseded snapshots
- confidence: sure

## A row change includes an unrelated resize that has not reached ResizeObserver yet
- where: packages/editor/src/useHoldContentUnderChrome.ts:39 (useHoldContentUnderChrome)
- scenario: A window narrows enough to wrap a row and the app adds another row before the browser delivers the resize observation. The layout effect subtracts the height from before both changes and pans for the wrap as well as the new row. The hook promises to compensate for the row change alone.
- evidence: read
- severity: low
- size: design
- cause: observer baseline can lag layout
- confidence: sure

## Page navigation and single-page settling can choose a hidden page
- where: packages/editor/src/usePages.ts:97 (usePages)
- scenario: Hide a middle page and pan the workspace over its footprint. Step skips that page using nodeGates, but usePageVisit receives all placed pages and marks the hidden page current. In single-page mode the same list lets useSettledPage center the view on the blank footprint. Page order still needs the hidden page for indexing, while visible-page selection needs the drawn pages.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePageVisit.ts, packages/editor/src/usePageSettle.ts
- size: design
- cause: navigation paths disagree on page visibility
- confidence: sure

## An animated visit forgets its destination on the first interpolated frame
- where: packages/editor/src/usePageVisit.ts:102 (usePageVisit)
- scenario: Call goTo on a small page next to a larger one using the documented animated sink. The first intermediate view differs from both from and to, so the hook clears the visit. If the destination fit shows more of the larger neighbor, shown reports that neighbor at the end and single-page settling can override the explicit visit.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePageSettle.ts
- size: design
- cause: intermediate animation frames treated as manual navigation
- confidence: sure

## A save completion can use the reporter for a different persistence configuration
- where: packages/editor/src/useSessionPersistence.ts:132 (useSessionPersistence)
- scenario: In the guide's large-document editor, an in-flight ordinary save finishes after the node count crosses the large-document threshold. The saved attempt invokes the latest onSaved callback, so the failure is presented with the large-document message even though that attempt used the ordinary configuration. Changing keys or caches can likewise deliver an old target's result to a new target's reporter.
- evidence: read
- severity: low
- size: line
- cause: save reporter dereferences live options on completion
- confidence: sure

## Adopting pages reports the same missing derivePose key twice
- where: packages/editor/src/snapshot.ts:103 (nodeSpecsFromSnapshot)
- scenario: Open a pre-page snapshot containing an envelope with dependsOn set to children and a derivePose key absent from this build, supplying fallback pages and an onSkip callback. The first read reports the missing function and installs a stand-in. Saving the adopted tree preserves the stand-in's original key, so the second read reports the same skipped field again. An app counting missing functions reports two for one field.
- evidence: read
- severity: low
- size: function
- cause: both reads of an adopted snapshot notify the caller
- confidence: sure

## Document clipboard shortcuts can run in the middle of a drag
- where: packages/editor/src/useDocClipboard.ts:10 (DOC_CLIPBOARD_KEYS)
- scenario: An editor installs useDocClipboard as its clipboard feature, copies some objects, then presses Cmd/Ctrl+V while still dragging an object. The default binding has no phase constraint and paste can mutate the document mid-drag. The repository's between-gestures binding rule keeps document-editing shortcuts from changing what a live gesture is moving.
- evidence: read
- severity: medium
- size: line
- cause: default key bindings omit the between-gestures phase
- confidence: sure

## Grid snapping outside the pages can use a different origin from the documented fallback
- where: packages/editor/src/usePageGrid.ts:60 (usePageGrid)
- scenario: With the grid drawn on page A, draw a shape in the pasteboard closer to page B, with the midpoint outside both pages and B's origin offset from A's lattice. The new-shape path in pageSnappedOn returns the nearest page B, so the cursor snaps to B's lattice even though usePageGrid says to use A's grid off every page.
- evidence: read
- severity: low
- fix: packages/editor/src/pageLattice.ts
- size: function
- cause: nearest-page lookup bypasses the off-page fallback
- confidence: sure

## Unmounting persistence can break undo on a scene that stays open
- where: packages/editor/src/useSessionPersistence.ts:68 (useSessionPersistence)
- scenario: A host restores a persisted editing session, then unmounts the component responsible for storage while keeping the scene in its editor. An undo or redo of a restored selection operation needs the history adapter installed at restore time. Cleanup clears the adapter, so strict replay throws instead of applying the operation. Cleanup also clears a replacement adapter the host installed while the persistence component was mounted.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/historyForm.ts
- size: design
- cause: scene-wide history adapter tied to the storage component's lifetime
- confidence: sure

## A value-equal ruler origin rebuilds the contribution during a drag
- where: packages/editor/src/useEditorRulers.ts:47 (useEditorRulers)
- scenario: A host passes origin as an inline point with fixed coordinates and rerenders during a guide drag, for example after a viewport update. The point's new identity replaces the rulers contribution and resets its draft state. The installed rulers no longer draw the draft that the original drag started. The options document calls out identity semantics for root and lengths only.
- evidence: read
- severity: medium
- size: line
- cause: origin object identity used in memo dependencies
- confidence: sure

## Vertical-only CSS scaling makes toolbar compensation too large
- where: packages/editor/src/useHoldContentUnderChrome.ts:8 (layoutHeight)
- scenario: Embed the editor under an ancestor with scaleY(1.5) and add a 32 CSS-pixel row. Width is unchanged, so the width ratio leaves the measured 48-pixel height delta unchanged. The hook pans by 48 local pixels although the workspace moved by 32 local pixels.
- evidence: read
- severity: low
- size: function
- cause: horizontal scale used to undo vertical scaling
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

<!-- done: 12 findings, files read: 12 -->
