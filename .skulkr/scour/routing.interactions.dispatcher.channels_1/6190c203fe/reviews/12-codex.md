## A hover-off uses modifiers from the last move instead of the pointerleave
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:307 (onLeave)
- scenario: Move over the canvas without Shift, then hold Shift while moving directly onto a sibling, with no intervening key notification to this dispatcher. The pointerleave carries Shift, but only its pointer ID reaches leave(), which passes the last on-canvas sample to hoverReports.leave(). A Shift hover-off binding misses this exit even though Shift is in the exit event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exit event modifiers discarded
- confidence: sure

## Replacing a drop preview can strand one opened by the outgoing preview's cleanup
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:65 (dropPreview.show)
- scenario: A preview returns a cleanup that synchronously dispatches a dragover for another preview on the same surface. Replacing the first preview calls that cleanup through end(), and the nested show installs its own cleanup. The outer show then overwrites shown and can overwrite stop with a third cleanup, so ending the drag leaves the nested preview visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: replacement overwrites reentrant preview state
- confidence: sure

## A page peer leaves a document listener behind when a widget stops the keystroke
- where: packages/routing/src/interactions/dispatcher/channels/keyPeers.ts:57 (onBubble)
- scenario: Put a keyboard-first dispatcher and a page-phase peer on the same surface. Press a key the first dispatcher declines while a focused child stops propagation in its keydown handler. Each such press installs another document listener. None fires while the child keeps stopping these events, and unmounting both dispatchers leaves the listeners and their captured surfaces and events alive until a keydown reaches the document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: once listener depends on propagation for cleanup
- confidence: sure

## A carry's fallback drop can use coordinates from the wrong view
- where: packages/routing/src/interactions/dispatcher/channels/carry.ts:65 (receive)
- scenario: A carry enters view A at a valid point and starts no handle there. It moves into view B where the documented clientToWorld mapping returns null, and is dropped there without mapping again. The move updates pin.route to B while pin.last still contains A's world point and hit. The fallback dispatch offers A's old drop facts to B's bindings and actions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: saved route updated independently of saved input
- confidence: sure

## Moving to a point with no world mapping leaves the previous cursor prediction active
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:173 (hoverPainting.refresh)
- scenario: Move from a resize affordance into a sibling view on the same surface whose clientToWorld returns null at that point. idleCursor returns undefined without publishing a prediction, and refresh leaves the old resize override and live trace in place even though a press there maps to nothing. The old cursor can persist for every move in that region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmappable refresh skips withdrawing prior prediction
- confidence: sure

## A drop accepted before its file type is known can navigate the browser on release
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:122 (onDrop)
- scenario: Drag a local PDF onto a canvas with only an image drop binding in a browser that withholds the file MIME during dragover. The unknown MIME can match the image binding, so the canvas shows a copy target and cancels dragover. When the actual PDF type is revealed at drop, leaveAll has already discarded the acceptance state, and the handler returns before preventDefault. The browser can open the PDF in the tab after the canvas advertised that it would take the drop.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drop forgets provisional ownership
- confidence: likely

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
