## A drag released in another view leaves hover history in the press view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:237 (released)
- scenario: Hover in view A, then drag with no held-hover binding to view B and release in B → the release refreshes hover facts while still routed to A, so A's hover-off waits for a later move or leave. Release should send the crossed hover-off immediately and establish B's hover history.
- evidence: read
- severity: medium
- size: line
- cause: release hit testing uses the previous route
- confidence: likely

## A canvas keymap and a yielding dispatcher disagree about AltGr input
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:28 (keptBy)
- scenario: With a modal keymap open on the canvas holding keys, type an AltGr character outside a text field on a layout that reports Ctrl+Alt for AltGr. A yielding page dispatcher that hears the event first can run its Ctrl+Alt binding because the holder predicts that a Ctrl chord passes through. The canvas keyboard channel strips Ctrl and Alt before routing that character, so the modal keymap actually owns it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: ownership prediction uses different modifiers from dispatch
- confidence: sure

## Drop ownership checks receive incomplete items even on the drop event
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:103 (onDrop)
- scenario: A file-drop action uses its typed enabled predicate to accept items with kind file and a supported filename extension. Drop a supported file on the canvas. The ownership check supplies MIME-only records whose kind is absent, so the predicate rejects the drop before the actual File ever reaches the action. A predicate that directly reads file metadata can instead throw if it uses MIME to narrow its input. Preview and ownership checks need an explicit pending-item contract, with content-dependent checks running once the items are materialized.
- evidence: read
- severity: medium
- fix: packages/routing/src/ingestion/ingestItems.ts, packages/routing/src/interactions/dispatcher/inputFacts.ts, packages/gestures/src/ui/inputEvent.ts
- size: design
- cause: pending drag descriptors impersonate materialized ingest items
- confidence: sure

## Delayed cursor prediction can reuse an affordance removed by a shortcut
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:159 (resolve)
- scenario: Rest the pointer on a selection handle with its own cursor, then use a shortcut that clears the selection. The delayed refresh sees the same Hover object and routed view, so it can reuse the cached handle and keep showing its cursor until the pointer moves. The delayed refresh should hit-test the committed scene.
- evidence: read
- severity: medium
- size: function
- cause: hover hit cache survives the state change that requested a new prediction
- confidence: sure

## Click cursor prediction omits the screen point supplied to the real click
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:108 (idleCursor)
- scenario: Bind a click action whose cursor callback chooses its cursor from the client point, for example an action that opens a popover on the inward side of a view edge. Real clicks carry clientX and clientY through the input facts, but the prediction supplies undefined for both, so the callback cannot preview the side the click will use.
- evidence: read
- severity: low
- size: line
- cause: synthetic click drops client coordinates
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts
packages/routing/src/interactions/dispatcher/channels/keysDown.ts

<!-- done: 5 findings, files read: 11 -->
