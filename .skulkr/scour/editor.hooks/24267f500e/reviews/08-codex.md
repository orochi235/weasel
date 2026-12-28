## A failed save is abandoned when switching autosave targets
- where: packages/editor/src/useAutosave.ts:126 (useAutosaveSource)
- scenario: A session's latest edit reaches the debounce, but storage temporarily refuses the write. After storage recovers, the host switches to another scene or storage target. There is no pending timer to flush, and the old target's failure state is discarded, so the old edit never gets the leave-time retry it would get if the hook unmounted after storage recovered.
- evidence: read
- severity: medium
- size: function
- cause: target changes flush only pending timers
- confidence: sure

## A busy save blocks the latest edit from starting on pagehide
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: An asynchronous record-cache write is in progress when another edit arrives and the user closes the tab. The leave handler captures the latest edit, but its storage write is only attached to the previous promise. If the page goes away before that promise settles, the latest write never starts.
- evidence: read
- severity: medium
- size: design
- cause: leave-time writes wait on the ordinary save queue
- confidence: sure

## Legacy page adoption reports a missing derived-pose key twice
- where: packages/editor/src/snapshot.ts:103 (nodeSpecsFromSnapshot)
- scenario: Open a pre-page-node snapshot containing a group with `dependsOn: 'children'` and a missing `derivePoseKey`, using the default skip policy and an `onSkip` reporter. The adoption load reports the missing key and installs core's stand-in. Serialization preserves that stand-in's key, so the second read reports the very same omitted field again.
- evidence: read
- severity: low
- size: function
- cause: both passes report the same unresolved registry key
- confidence: sure

## Application data migrations receive undefined for engine-owned page nodes
- where: packages/editor/src/snapshot.ts:104 (nodeSpecsFromSnapshot)
- scenario: Extend the documented node-data migration pattern with `({ fill }) => ({ fill: fill ?? '#fff' })` for a document whose mark data is typed as an object. Pass fallback pages for an older snapshot. Adoption creates a run and pages with undefined data, and the migration throws on those nodes even though every saved mark has valid data.
- evidence: read
- severity: medium
- size: design
- cause: engine-owned page structures use the application data migration
- confidence: sure

## An animated page visit loses its destination on the first intermediate frame
- where: packages/editor/src/usePageVisit.ts:102 (usePageVisit)
- scenario: With an animated ViewSink, go to a small page whose fitted viewport also shows a larger neighboring page with more visible area. The first intermediate view is neither the starting view nor the destination, so the hook drops the explicit visit. On arrival `shown` follows the larger neighbor, and single paging can settle to that neighbor instead of honoring the requested page.
- evidence: read
- severity: medium
- size: design
- cause: animated intermediate views are treated as external navigation
- confidence: sure

## The view stops following the held page after a deletion fallback
- where: packages/editor/src/usePageVisit.ts:107 (usePageVisit)
- scenario: Visit the last of three pages and delete it, with the remaining pages outside the viewport. The hook reports the middle page as held. Reorder that middle page without changing the camera. The previous committed page used by the follow code is undefined because `last` still names the deleted page, so the view does not move with the reported held page.
- evidence: read
- severity: low
- size: function
- cause: the committed follow target ignores the deletion fallback
- confidence: sure

## Single paging can lose the fitted page when the workspace changes aspect ratio
- where: packages/editor/src/usePageSettle.ts:99 (useSettledPage)
- scenario: With zero padding, fit a 100×100 page at the origin into a 100×100 workspace, with a 1000×100 adjacent page starting at x=120. Resize the workspace to 500×80. At the old scale of 1, the larger neighbor now has more visible area. The hook tests whether the old view fit that neighbor, fails the test, and treats scale 1 as user zoom above the neighbor's 0.5 fit. It leaves the old view in place instead of refitting the original page at 0.8.
- evidence: read
- severity: medium
- size: function
- cause: resize recovery remembers dimensions without the fitted page
- confidence: sure

## Switching the persisted document can overwrite its saved undo stack without restoring it
- where: packages/editor/src/useSessionPersistence.ts:75 (useSessionPersistence)
- scenario: A host keeps one mounted editor while switching from scene A to scene B. It reads B's saved scene before passing it with B's storage keys, and B has a valid paired history in storage. The hook changes the adapter, subscriptions and autosave target, but the mount-only restoration already ran for A. B's first autosave replaces its valid stored history with the initially empty stack.
- evidence: read
- severity: medium
- size: function
- cause: history restore is keyed to mount while autosave is keyed to the document
- confidence: sure

## A queued autosave can begin writing while a hold is active
- where: packages/editor/src/useAutosave.ts:113 (useAutosaveSource)
- scenario: One asynchronous write is still running when a later edit's debounce expires. The later save clears the pending slot and queues its actual write. Call `hold()` before the first write finishes and leave it held. Once the first write completes, the queued write starts even though the hold promises that nothing is written while it stands.
- evidence: read
- severity: medium
- size: design
- cause: hold only covers the pending timer, leaving the write queue ungated
- confidence: sure

## Flushing an old autosave target can save the replacement document under the old key
- where: packages/editor/src/useAutosave.ts:127 (useAutosaveSource)
- scenario: An editor reuses one mutable scene for multiple documents. An edit to A is still pending when the host replaces the scene's contents with B and changes the persistence keys to B. The target-change flush calls the old writer, which still points at that same mutable scene. It reads B's contents and writes them to A's keys, overwriting A instead of saving its pending edit.
- evidence: read
- severity: high
- fix: packages/editor/src/useSessionPersistence.ts
- size: design
- cause: the pending target captures its keys but reads mutable document contents at flush time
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
<!-- done: 10 findings, files read: 12 -->
