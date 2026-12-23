## A release beyond the canvas can restore its hover cursor outside
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:266 (released)
- scenario: Start a captured drag inside the canvas and release just beyond its bounds before an outside move is delivered. The pointer channel sends the release to this method, but only a previous leave or outside move puts the pointer in outside. The release therefore creates an outside hover position and schedules paint there. The canvas should withdraw the hover and its prediction.
- evidence: read
- severity: medium
- size: function
- cause: release trusts the last move's containment
- confidence: sure

## Hover-off on release can leave a view that never received a hover
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:70 (released)
- scenario: Hover a shape in view A, press, drag to view B without a held-hover binding, and release. The release sends hover-off to A and silently saves B as the current hover. Leave the canvas without another move. B receives hover-off with a from hit for the release point even though it received no hover there.
- evidence: read
- severity: low
- size: function
- cause: release baseline doubles as delivered hover state
- confidence: sure

## Teardown during a drop preview can strand its cleanup
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:58 (show)
- scenario: An action preview mounts an overlay, synchronously closes the surface through a dep, and returns the overlay remover. Teardown calls ingest.end and preview.end before preview returns. The returned cleanup is then installed on the detached channel and never runs. Teardown should also dispose the result of the preview it interrupted.
- evidence: read
- severity: medium
- size: function
- cause: cleanup assigned after reentrant teardown
- confidence: sure

## A stationary drop preview keeps drawing through a replaced view dependency
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:53 (show)
- scenario: A view supplies its preview layer through the documented per-event deps callback. Replace that layer while a file is hovering at the same point. The same action and params pass the equality check, so the old layer retains the preview and the new layer receives none. The subsequent drop resolves deps against the new layer.
- evidence: read
- severity: medium
- size: function
- cause: preview cache omits resolved dependencies
- confidence: sure

## A delayed text drop can land in a replacement view with the same ID
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:128 (onDrop)
- scenario: Drop a text flavor into a panel, then replace the panel with a new view registered under the same ID while DataTransferItem.getAsString is pending. hasView finds the replacement. The drop dispatches against its context with world coordinates computed for the removed panel. The comment requires the drop to end with the original view.
- evidence: read
- severity: medium
- size: function
- cause: drop lifetime check uses a reusable view ID
- confidence: sure

## Crossing views during a press can fire an idle target-leave binding
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:52 (hover)
- scenario: In a view with a target-specific ordinary hover-leave binding and a held-hover binding, press and cross into another view while held. Cross-view hover-off bypasses the matcher's held check and runs the ordinary target-leave binding. The documented held-hover rule limits target-to-target leaves during a press to bindings that accept held movement.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/match.ts
- size: function
- cause: crossed hover-off bypasses held filtering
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
packages/routing/src/interactions/dispatcher/channels/keystroke.ts

<!-- done: 6 findings, files read: 12 -->
