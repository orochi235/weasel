## Release after an unheard drag records the hover in the press view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:237 (hoverCursorInput.released)
- scenario: Hover a node in view A, start a drag there with no held-hover binding, drag over view B, and release inside the surface. The pointer channel ends the pin without updating the current route. The hover channel samples the release in A, so A gets no crossing hover-off when the pointer stops in B. The later cursor refresh routes to B but leaves the hover facts in A.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: line
- cause: release facts sampled before idle rerouting
- confidence: sure

## Leaving with one pointer clears the hover of a surface still occupied by another
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:204 (hoverCursorInput.leave)
- scenario: Move a mouse over a node and leave it there, then move a hovering pen over the same surface and lift the pen out of range. The pen is the last pointer, so its leave clears the cursor and hover. The mouse is still over the node and the surface's pointer tracker still records it, but the mouse cursor prediction and hover stay cleared until it moves.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts
- size: design
- cause: hover state stores only the latest pointer
- confidence: likely

## Page shortcuts can take an AltGr character that an open canvas keymap keeps
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:28 (keptBy)
- scenario: With a canvas modal keymap open and holding the keys, type AltGr+Q for @ on a German Windows layout. A canvas-less capture dispatcher using yieldKeys and binding Ctrl+Alt+@ can take the keystroke first. The holder checks the reported Ctrl+Alt chord, which the keymap passes through. The canvas keyboard channel would strip Ctrl and Alt before routing, so its modal keymap would keep @.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts
- size: function
- cause: yield prediction and dispatch use different AltGr normalization
- confidence: sure

## Hover-only views can redirect keys intended for the currently active view
- where: packages/routing/src/interactions/dispatcher/channels/keyboard.ts:111 (consider)
- scenario: Start a pointer drag in view A, move over view B while the pointer stays captured, and press a held-scope shortcut whose binding is available only in A. The pointer router still has A pinned, but the keyboard channel routes both held and over bindings to B before matching. The held binding in A is skipped even though the pointer route still belongs to A.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: design
- cause: pointer location supplies the route for both key reaches
- confidence: likely

## Drop ownership is resolved on placeholders even when the payload can already be read
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:103 (ingestInput.onDrop)
- scenario: Register a file drop binding whose gate reads the file name through the typed items array, such as accepting project files by extension. Once a real project file reaches drop, the synchronous ownership check still supplies pending descriptors without a file, so the gate cannot accept it and materialization never runs. The same gate can accept the materialized item during final dispatch.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/ingest.ts, packages/routing/src/ingestion/ingestItems.ts
- size: design
- cause: preflight reuses dragover placeholders for the readable drop
- confidence: likely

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

