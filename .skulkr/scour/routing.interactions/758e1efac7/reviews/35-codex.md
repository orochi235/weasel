## Physical numpad bindings are flagged as reserved tab-selection shortcuts
- where: packages/routing/src/interactions/browserReservedKeys.ts:94 (codeKey)
- scenario: A binding uses `key: 'End', code: 'Numpad1', mods: { mod: true }` for the keypad's End position. The reservation check converts Numpad1 to the main row's 1 and reports tab selection, even when Num Lock is off and the key is End.
- evidence: read
- severity: low
- size: line
- cause: keypad codes collapsed into digit-row keys
- confidence: likely

## Carry enters a surface that a leave callback has moved out from under the pointer
- where: packages/routing/src/interactions/carry/carry.ts:140 (startCarry)
- scenario: Moving from A toward B triggers A's leave. A synchronously lays an overlay over B or moves B away while leaving B registered. The carry still enters B using the hit from before the callback. On pointerup this can immediately drop on the covered or displaced B.
- evidence: read
- severity: medium
- size: function
- cause: hit result reused after a layout-changing callback
- confidence: sure

## A handled drag Escape still reaches other window capture listeners
- where: packages/routing/src/interactions/pointerSession/escapeTakers.ts:25 (offerEscape)
- scenario: A host adds a window capture Escape handler to dismiss an overlay after a drag session has registered its handler. One Escape cancels the drag, then the later window capture handler dismisses the overlay too. The documented taken press is supposed to stop there.
- evidence: read
- severity: medium
- size: line
- cause: stopPropagation allows remaining listeners on the same target
- confidence: sure

## A handle drag reports a later hover point as the release point
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:233 (useHandleDrag)
- scenario: A handle loses capture while still connected, its release happens outside the document, then the mouse returns with no buttons held. The pointer session ends at the returning move by default. The handle calls onEnd with that move's coordinates and can commit an edit where the pointer was never released.
- evidence: read
- severity: medium
- size: line
- cause: inherits synthetic release policy despite promising an actual release point
- confidence: sure

## A control sweep edits segments crossed after an unseen release
- where: packages/routing/src/interactions/sweep/sweep.ts:205 (createSweepDrag)
- scenario: Drag across a SegmentedBar, release where the page misses pointerup, then return over a different segment. The control drag reports the returning move with reason 'missed'. The sweep ignores that reason and traverses the line to the returning point, toggling segments crossed with the button up. Recovery should leave those segments untouched.
- evidence: read
- severity: medium
- size: line
- cause: sweep uses the release coordinates regardless of end reason
- confidence: sure

## Sweep item lookup can climb outside a surface in a closed shadow root
- where: packages/routing/src/interactions/sweep/sweep.ts:93 (itemOf)
- scenario: A surface inside a closed shadow root contains a slot. Its assigned light-DOM child has no item key, but the shadow host or an ancestor has a key recognized by the same keyOf. The containment check accepts the slotted child, while the walk follows its light-DOM parent and can return an item outside the sweep surface.
- evidence: read
- severity: low
- fix: packages/routing/src/interactions/elementAt.ts
- size: function
- cause: containment and ancestor traversal disagree on closed slots
- confidence: sure

## A throwing control-drag initializer leaves its pointer session open
- where: packages/routing/src/interactions/controlDrag/controlDragInput.ts:137 (attach)
- scenario: A control's begin callback throws while opening an edit. The pointer channel already created a session, and the throw bypasses its usual no-run cancellation. The input drops the dispatcher reference as idle without disposing it. Until release, Escape, or blur, the failed drag still owns the pointer and can block a parent drag.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/pointer.ts
- size: function
- cause: idle cleanup discards the attachment after an exception before session cancellation
- confidence: sure

## A throwing handle-drag initializer leaves an active drag
- where: packages/routing/src/interactions/handleDrag/handleDrag.ts:244 (useHandleDrag)
- scenario: A consumer's onStart fails while preparing the edit. Capture and listeners are already installed, so subsequent pointer events still invoke onMove and onEnd against the failed initialization. The failed start should cancel the session before later events can progress it.
- evidence: read
- severity: medium
- size: function
- cause: start callback runs after opening the session without failure cleanup
- confidence: sure

## Files read

packages/routing/src/interactions/browserReservedKeys.ts
packages/routing/src/interactions/carry/carry.ts
packages/routing/src/interactions/carry/index.ts
packages/routing/src/interactions/controlDrag/controlDrag.ts
packages/routing/src/interactions/controlDrag/controlDragInput.ts
packages/routing/src/interactions/controlDrag/editRun.ts
packages/routing/src/interactions/controlDrag/index.ts
packages/routing/src/interactions/controlDrag/useControlDrags.ts
packages/routing/src/interactions/elementAt.ts
packages/routing/src/interactions/handleDrag/handleDrag.ts
packages/routing/src/interactions/keyHelpers.ts
packages/routing/src/interactions/layoutKeys.ts
packages/routing/src/interactions/pointerSession/escapeTakers.ts
packages/routing/src/interactions/pointerSession/index.ts
packages/routing/src/interactions/pointerSession/pointerSession.ts
packages/routing/src/interactions/pointerSession/swallowClick.ts
packages/routing/src/interactions/scratchKey.ts
packages/routing/src/interactions/sweep/index.ts
packages/routing/src/interactions/sweep/sweep.ts
packages/routing/src/interactions/thresholdDrag/index.ts
packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts

<!-- done: 8 findings, files read: 21 -->
