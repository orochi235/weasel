## Local autosave can roll back to the value from before another writer's successful save
- where: packages/editor/src/useAutosave.ts:76 (useAutosave)
- scenario: An autosave writes A to a localStorage key, then the host uses writeSession to save B to the same key. A subsequent autosave to that key whose primary flush fails takes its rollback baseline from its already-open local cache, which can still contain A. The rollback can overwrite B with A when storage accepts the rollback. Serialization through writeSlots orders writes but does not reopen the cache, unlike writeSession.
- evidence: read
- severity: medium
- size: function
- cause: local cache retained across independent writers
- confidence: likely

## Unmounting the editor leaves machine font outlines enabled
- where: packages/editor/src/useMachineFontOutlines.ts:38 (useMachineFontOutlines)
- scenario: Enable outlines in WeaselDraw, grant permission, then unmount the editor. The cleanup only suppresses the refusal callback, so the global font registry keeps the outline holds. If permission was granted and the font reads finish after unmount, the success handler still sees enabled and leaves the newly registered holds in place too.
- evidence: read
- severity: medium
- size: function
- cause: cleanup only invalidates refusal reporting
- confidence: sure

## A chrome element removed for a row change leaves the canvas displaced
- where: packages/editor/src/useHoldContentUnderChrome.ts:27 (useHoldContentUnderChrome)
- scenario: A host passes a stable ref to a strip rendered only while its one row is present. Removing the row clears the ref before the layout effect. The early return leaves the view fixed despite the strip collapsing, and the ResizeObserver stays attached to the old element. A strip first mounted after an empty initial render also never gets observed.
- evidence: read
- severity: medium
- size: function
- cause: null ref ignored and observer keyed by ref identity
- confidence: sure

## Document values returned by the snapshot reader share decoded typed arrays
- where: packages/editor/src/snapshot.ts:77 (docFromSnapshot)
- scenario: A document stores Float32Array samples in a doc value. A caller loads the decoded snapshot with docFromSnapshot and edits the samples in the returned copy. The decoded snapshot changes too, so loading it again reads the edited samples instead of the original ones. This path never goes through core's typed-array-copying detach.
- evidence: read
- severity: medium
- size: function
- cause: copyPlain shares typed arrays
- confidence: sure

## Registry upgrades run twice when the snapshot reader adopts pages
- where: packages/editor/src/snapshot.ts:102 (nodeSpecsFromSnapshot)
- scenario: A registry supplies a node upgrade that adds one to a stored numeric field. A snapshot already using page nodes runs the upgrade once. A snapshot with the same node plus legacy page metadata runs it in loadScene during adoption and again after the temporary scene is serialized. The value advances twice and the second pass also sees the newly minted page nodes.
- evidence: read
- severity: medium
- size: function
- cause: upgraded snapshot sent through the upgrade registry again
- confidence: sure

## Single-page settling resets zoom on a flipped horizontal axis
- where: packages/editor/src/usePageSettle.ts:92 (usePageSettle)
- scenario: Supply a mirrored view with scale.x = -2 on a page whose fitted horizontal scale is -1, and let a pan settle. The comparison tests -2 > -1.01 and sends the fit, taking away the user's zoom. At a zoomed-out -0.5 it instead returns early and leaves the page unsettled.
- evidence: read
- severity: medium
- size: line
- cause: signed scale compared as a zoom magnitude
- confidence: sure

## A single-page fit can be lost if the workspace shrinks before the idle callback
- where: packages/editor/src/usePageSettle.ts:78 (usePageSettle)
- scenario: Fit a page using usePageFit or goTo, then shrink the workspace before the first 150 ms settle timer runs, such as while the user is resizing the window. The timer for the original size is canceled and fittedAt remains null. At the smaller size the same view is above the new fit scale, so it is treated as deliberate zoom and remains clipped.
- evidence: read
- severity: medium
- size: function
- cause: fitted view recognized only after the debounce
- confidence: sure

## Going to a zero-area page can forget the requested page immediately
- where: packages/editor/src/usePages.ts:117 (usePages)
- scenario: With page one visible at HOME_VIEW, call goTo for a later page whose width and height are zero. show visits that page and sends HOME_VIEW because it has no extent. The next render still sees page one and useShown overwrites the visit. shown remains page one and step or add operates relative to it, despite the documented fallback to a visited page with no area.
- evidence: read
- severity: medium
- size: function
- cause: visible page immediately overwrites explicit visit
- confidence: sure

## A scene edit can be missed when the host hides before a new save is scheduled
- where: packages/editor/src/useSessionPersistence.ts:96 (useSessionPersistence)
- scenario: After a successful save, a host synchronously edits the scene and unmounts its editor in the same React update, such as a command that commits a final change and closes the document. No render of the mounted persistence hook observes the new versions. The autosave cleanup finds no pending callback and storage retains the previous scene. The same issue affects a leave event delivered before the effect schedules the new revision.
- evidence: read
- severity: high
- fix: packages/editor/src/useSessionPersistence.ts, packages/editor/src/useAutosave.ts
- size: design
- cause: dirty state inferred only from committed React effects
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
packages/editor/src/usePages.ts
packages/editor/src/useSessionPersistence.ts

<!-- done: 9 findings, files read: 11 -->
