## Release across a view boundary records hover in the drag's old view
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:237 (released)
- scenario: Hover in view A, start a drag there with no held-hover binding, move into adjacent view B and release inside the shared canvas. The pointer channel unpins the view before calling this method but leaves A routed. The stale hover refresh hit-tests B's release point through A, so the next hover in B emits A's crossed hover-off with the release coordinates and hit classification from the wrong view. Release should route to B before refreshing the hover facts and notify A using its prior hover.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/hoverFacts.ts
- size: line
- cause: hover facts refreshed before the idle route
- confidence: sure

## The canvas and the app disagree about AltGr input in an open keymap
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:27 (keptBy)
- scenario: A Windows layout types `[` through AltGr while a nested canvas holds the keys and has a keymap open. An earlier app capture listener configured with `yieldKeys` can take a Ctrl+Alt+[ binding because the prediction treats the keystroke as a Ctrl chord that passes through the keymap. The canvas would route the same event as bare `[` and let its keymap bind or swallow it.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts
- size: function
- cause: AltGr normalization missing from ownership prediction
- confidence: sure

## Drop preview reuse misses changes from a file to a string with the same MIME
- where: packages/routing/src/interactions/dispatcher/channels/dropPreview.ts:24 (shownWith)
- scenario: A drag source leaves a text/plain file preview active, and a new drag reports one text/plain string at the same point with the same action and other parameters. For example, a canceled drag can leave the canvas without a final dragleave being delivered. The preview deduplicates the two inputs, so the standard ingest preview can keep the square file ghost instead of drawing the thin string ghost. Pending kind is available on both inputs.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: preview key omits pending item kind
- confidence: likely

## A forced copy drop effect rejects move-only drags
- where: packages/routing/src/interactions/dispatcher/channels/ingest.ts:69 (onDragOver)
- scenario: Drag a matching text payload from a DOM source that declares `effectAllowed = 'move'`. The canvas shows its preview and drop-over class and forces `dropEffect = 'copy'`. The browser has no allowed copy operation and the drop cannot run. The canvas should show acceptance only when its advertised copy operation is available.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: source's allowed operations ignored
- confidence: sure

## Releasing a second pointer replaces the resting pointer's hover
- where: packages/routing/src/interactions/dispatcher/channels/hoverCursor.ts:233 (released)
- scenario: On a touchscreen laptop, leave the mouse resting over a handle and tap elsewhere on the same canvas without moving the touch pointer. The touch release replaces the mouse's hover position and pointer ID. The touch pointer's ensuing leave clears the cursor, and the resting mouse does not recover its handle cursor until it moves. A release from a pointer that never took over hover should preserve the resting pointer's position.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: release replaces hover without checking pointer identity
- confidence: likely

## A keymap's suppressed repeats can still run the app shortcut
- where: packages/routing/src/interactions/dispatcher/channels/keymapHolders.ts:26 (keptBy)
- scenario: A nested canvas holds the keys. Its one-shot keymap binds q and closes after using it, while the app has an earlier capture listener with yieldKeys and an ordinary q binding. Keep q held. The canvas records that repeats should be quiet, but the app's ownership check sees no open keymap and runs its binding before the canvas can consume the repeat. The same physical keystroke should stay quiet until release.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/attachInput.ts
- size: design
- cause: ownership prediction ignores per-key repeat suppression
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
<!-- done: 6 findings, files read: 11 -->
