## A failed newer capture can lose its leave retry when an older write succeeds
- where: packages/editor/src/useAutosave.ts:104 (useAutosaveSource)
- scenario: An IndexedDB write for revision A is pending when capturing revision B throws in a session serializer. The catch marks the target failed, but A's success then clears that flag. Closing the editor after A finishes skips the leave retry of B and keeps the older document.
- evidence: read
- severity: medium
- size: function
- cause: capture failures and older write completions share one unversioned flag
- confidence: sure

## Writes to a new target wait behind a slow write to the old target
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: Switch documents while the old document is being written to IndexedDB, then hide or close the tab with a pending save to the new document. The leave handler captures the new entries but queues the write behind the old one, so the new write has not even started when the browser suspends the page. Independent documents can start writing immediately.
- evidence: read
- severity: medium
- size: function
- cause: one write queue spans independent targets
- confidence: sure

## Snapshot adoption can report the same skipped derivation twice
- where: packages/editor/src/snapshot.ts:103 (nodeSpecsFromSnapshot)
- scenario: Load a legacy paged snapshot with an unregistered `derivePose` key on a group that derives from its children and provide `onSkip`. The adoption load reports the skip and installs core's keyed stand-in. Re-serialization preserves that key, so the second read reports the same skip again. A caller counting omitted features gets two omissions for one field.
- evidence: read
- severity: low
- size: function
- cause: both reads emit skip diagnostics during page conversion
- confidence: sure

## An animated visit forgets the requested page on its first intermediate frame
- where: packages/editor/src/usePageVisit.ts:102 (usePageVisit)
- scenario: With an animated view sink, go from a large page to a small adjacent page in a wide workspace. The first interpolated view matches neither endpoint, so the hook clears the visit. Even when the animation reaches the exact fit of the small page, the large neighbor can occupy more viewport area. The shown page and the origin for Step and Add then remain the large neighbor instead of the explicitly visited small page.
- evidence: read
- severity: medium
- size: design
- cause: animated travel is treated as an external departure
- confidence: sure

## Moving a page during a visit can leave the animation headed for its old location
- where: packages/editor/src/usePageVisit.ts:49 (usePageFollow)
- scenario: Start an animated visit to page B and reorder it before the first animation frame, while the committed view is still on page A. Follow declines the move because the visit targets a different page from the committed one. The visit and the running animation both retain B's old coordinates, so the animation arrives at the wrong spot.
- evidence: read
- severity: medium
- size: design
- cause: page relayout updates the held view but does not retarget an outstanding visit
- confidence: sure

## The chrome compensation includes unrelated wrapping when both changes land together
- where: packages/editor/src/useHoldContentUnderChrome.ts:40 (useHoldContentUnderChrome)
- scenario: Narrow the window enough to wrap the existing tool-options row, then show the character row before the ResizeObserver delivery. The layout effect subtracts the old unwrapped height from the new total and pans for both changes. The hook promises to let wrapping move the content and compensate only for the added row.
- evidence: read
- severity: low
- size: design
- cause: one height sample combines row changes with unrelated layout changes
- confidence: likely

## Stepping skips pages whose paper the editor still draws
- where: packages/editor/src/usePages.ts:112 (usePages)
- scenario: In Draw with three pages, hide the middle page node and step forward from the first. Step jumps straight to the third because it treats the node's hidden flag as a paper-visibility gate. The same hook supplies that middle page in `placed` to Draw's paper layer, which still draws its sheet. The visible paper and the step order disagree about whether that page is shown.
- evidence: read
- severity: medium
- fix: packages/editor/src/paperLayer.ts, packages/core/src/core/pages/usePlacedPages.ts
- size: design
- cause: step filters scene visibility independently of the paper layer
- confidence: sure

## A resize can settle onto a neighbor instead of refitting the page that was fitted
- where: packages/editor/src/usePageSettle.ts:99 (useSettledPage)
- scenario: Start fitted to a 100×100 page next to a 1000×1000 page, using a 200×200 workspace and zero padding. Widen the workspace to 1200×200. At the old fit the enlarged world rectangle sees more of the neighbor than the small page. Settle picks that neighbor first, compares the old view against the neighbor's old fit, and declines to refit because the old zoom exceeds the neighbor's fit. The previously fitted page is left off center.
- evidence: read
- severity: medium
- size: function
- cause: only the old viewport size is retained, not the previously fitted page
- confidence: sure

## Drawing on the pasteboard snaps to the nearest page's grid instead of the fallback grid
- where: packages/editor/src/usePageGrid.ts:60 (usePageGrid)
- scenario: Enable the pasteboard and a grid with spacing 20. With the first page shown at x=0 and a second page at x=145, draw entirely off both pages near the second page. The insert stays on the pasteboard, but the hook takes the nearest page from `pageSnappedOn` and snaps x to 145 modulo 20 instead of the shown page's x=0 lattice promised off every page.
- evidence: read
- severity: medium
- fix: packages/editor/src/pageLattice.ts
- size: function
- cause: the insertion query always chooses a nearest page even on the pasteboard
- confidence: sure

## Replacing the scene in a mounted editor can overwrite the new scene's saved undo stack
- where: packages/editor/src/useSessionPersistence.ts:75 (useSessionPersistence)
- scenario: A host loads document B's snapshot and passes a new scene and keys into the same mounted component after editing A. Autosave recognizes the new target and writes B, but the mount-only history effect has already run for A. The write replaces B's previously paired history with its initially empty stack.
- evidence: read
- severity: medium
- size: design
- cause: saving tracks the target while history restoration tracks the component lifetime
- confidence: sure

## Completion of an old save is delivered to the new target's reporter
- where: packages/editor/src/useSessionPersistence.ts:132 (useSessionPersistence)
- scenario: Switch from A to B while A's IndexedDB write is pending and supply a different `onSaved` for each document's status indicator. A's completion invokes the latest reporter for B, so B can show A's success or failure before B's own write finishes. Removing the reporter during the switch can also swallow an old write's error.
- evidence: read
- severity: medium
- size: line
- cause: the queued save captures a wrapper that reads the latest callback at completion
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

<!-- done: 11 findings, files read: 12 -->
