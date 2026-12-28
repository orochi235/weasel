## Hover moves omit the current keyboard modifiers
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:77 (hoverReports.hover)
- scenario: Move over a target while holding Shift, or press Shift while already hovering. The channel captures Shift but omits it from the hover event, so a Shift-hover binding cannot match and an unmodified binding can run. Hover-off forwards the modifiers.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dropped event modifiers
- confidence: sure

## Idle cursor prediction ignores held keyboard modifiers
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:103 (idleCursor)
- scenario: Give Shift-drag a different cursor from plain drag and press Shift while hovering. The channel reruns prediction, but its synthetic press and click lack Shift, so it continues to show the plain gesture's cursor and trace even though the real press routes to the Shift binding.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dropped modifiers on synthetic press
- confidence: sure

## Starting a replacement drop preview can orphan another preview's cleanup
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:65 (dropPreview.show)
- scenario: Drag from A to B, with A's cleanup synchronously dispatching a dragover that starts preview C. After the cleanup returns, the outer show assigns B and overwrites C's stop callback with B's. Leaving then removes B while C's preview remains.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement continues after reentrant cleanup
- confidence: sure

## Native context menus omit modifier keys
- where: packages/routing/src/interactions/dispatcher/channels/contextMenu.ts:37 (contextMenuInput)
- scenario: Shift-right-click on a surface that declares a Shift-context-menu binding and has no secondary drag there. The native menu path dispatches an event without Shift, so the Shift binding misses and a plain context-menu binding can run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dropped event modifiers
- confidence: sure

## An unmappable carry move can pair one view's coordinates with another view
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:65 (carryInput.receive)
- scenario: Enter view A without starting a carry handle, then move into view B where the current point maps to null. The move stores B as its route but retains A's last event. Release there and the drop fallback restores B and dispatches the event with A's world coordinates and hit classification.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: saved route updated before a successful sample
- confidence: sure

## A stopped keydown leaves a deferred peer listener on the document
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:57 (onBubble)
- scenario: A capture-phase keyboard channel declines a key and hands it to a same-surface page channel. A focused widget stops propagation before the document bubble phase. Each repeat stopped by that widget adds another listener retaining its event and peers. They survive dispatcher teardown and accumulate until an event of that type reaches the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: once-listener cleanup depends on bubbling
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/channels/carry.ts
packages/routing/src/interactions/dispatcher/channels/contextMenu.ts
packages/routing/src/interactions/dispatcher/channels/dropPreview.ts
packages/routing/src/interactions/dispatcher/channels/holdClock.ts
packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
packages/routing/src/interactions/dispatcher/channels/inView.ts
packages/routing/src/interactions/dispatcher/channels/ingest.ts
packages/routing/src/interactions/dispatcher/channels/keyPeers.ts
packages/routing/src/interactions/dispatcher/channels/keyboard.ts
packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
packages/routing/src/interactions/dispatcher/channels/keymapKeys.ts

<!-- done: 6 findings, files read: 12 -->
