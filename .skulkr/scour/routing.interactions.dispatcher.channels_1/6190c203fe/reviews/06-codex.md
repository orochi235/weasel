## A hover-off from a removed view reaches the root view
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:33 (reportOff)
- scenario: Hover in a split view, remove that view, then move over a surviving view. The crossing sends the removed view's hover-off and saved hit facts through the root dispatcher, using the root's coordinate transform. The root can run its own leave binding for a hover it never received.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale routed ID falls back to root
- confidence: sure

## Disposing the surface inside a drop preview leaves that preview running
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:58 (show)
- scenario: A consumer's preview callback creates a transient overlay, synchronously unmounts the dispatcher surface through an application callback, and returns the overlay cleanup. Teardown's ingest.end runs inside preview before stop is assigned, so it misses the cleanup and the overlay survives disposal.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup installed after reentrant end
- confidence: sure

## A modifier-specific hover can lose its matching leave event
- where: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts:58 (hover)
- scenario: A Shift+hover binding shows an overlay and removes it on hover-off. With the pointer stationary, release Shift and then leave the canvas. The modifier refresh replaces facts with the unmodified hit without emitting an off for the Shift hover. The later off has Shift false and cannot match the binding that showed the overlay.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: function
- cause: modifier refresh overwrites reported hover
- confidence: sure

## An unsupported drag is claimed by a catch-all drop binding
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:67 (onDragOver)
- scenario: Drag data containing only an unadmitted custom string MIME onto a surface with a drop binding that omits types. The item list is empty, but the untyped matcher accepts it. The canvas shows a copy cursor and claims the drop from its ancestors at line 118, then discards it at line 128. The empty payload should leave the drag available to the page or an enclosing surface.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: claim made before checking for an ingestible item
- confidence: sure

## Drop preview receives items that violate their declared type
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:58 (show)
- scenario: A typed preview distinguishes a file from a string using item.kind and draws a file-placement indicator for a dragged PNG. On dragover the item has pending and mime but no kind, so the ordinary discriminant check fails. The drop action later sees kind set to file for the same PNG. The preview needs an honest metadata item type with an available discriminant.
- evidence: read
- severity: medium
- fix: packages/routing/src/ingestion/ingestItems.ts, packages/routing/src/interactions/actions/action.ts
- size: design
- cause: pending item cast to materialized item
- confidence: sure

## A peer fallback loses the view under the pointer
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:117 (take)
- scenario: A two-view peer has a held-key binding restricted to the right view. Leave its saved route in the left view, then move into the right using the keyboard-only peer channel attached beside a pointer channel that routes independently. The peer's own listener tries its over bindings in the right view and restores the left route. When the key holder subsequently delegates the declined keystroke, askedOver suppresses over and keyView skips routing entirely, so the held-key fallback misses the right-view binding. If delegation happens first, both reaches are tried in the right view and it works.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: view routing coupled to over-binding deduplication
- confidence: sure

## Keymap yield prediction ignores engagement and action gates
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:142 (keeps)
- scenario: A cascading canvas keymap binds a chord to an action whose enabled gate currently fails, while a global yieldKeys dispatcher binds the same chord. The holder predicts that it keeps the chord using bindsInKeymap for both binding and firing checks. Actual keymap dispatch uses firesInKeymap for the firing check and can pass the chord on. The global dispatcher yields and the shortcut is lost. The prediction also supplies an empty engaged-owner set where dispatch supplies the live owners.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/keymapRoute.ts, packages/routing/src/interactions/dispatcher/dispatcher.ts
- size: function
- cause: yield prediction uses different inputs and checks from dispatch
- confidence: likely

## A carry leaving a removed view can invoke the root's carry action
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:42 (carryInput)
- scenario: Start a carry over a split view, close that view while the carry is live, then move off the canvas. The leave stage restores the removed view ID and skips rerouting, so DispatchCore falls back to the root and delivers the leave there. A root immediate carry-leave binding for the same type can run despite never receiving the carry's enter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pinned carry view is not checked for removal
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

<!-- done: 8 findings, files read: 12 -->
