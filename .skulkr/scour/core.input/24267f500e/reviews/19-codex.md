## A shifted repeat can leave a code-less key stuck after release
- where: packages/core/src/input/heldKeys.ts:94 (createHeldKeys.press)
- scenario: On a keyboard that reports a useful keyCode but no code, press 1, hold it while pressing Shift, then receive a repeat with key "!" and the same keyCode. The repeat installs another down entry. Releasing 1 while Shift is held matches "!" exactly and leaves the original "1" down until the next global release. Both events belong to one physical press.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyAttachment.ts
- size: function
- cause: code-less repeat identity follows the current character
- confidence: sure

## Press records survive unmatched code-less keyups
- where: packages/core/src/input/keyAttachment.ts:53 (createPresses.up)
- scenario: A code-less keyboard presses Shift+1, then releases Shift and sends a keyup for 1. HeldKeys removes the entry for ! by keyCode, but the attachment keeps the record for !. Different shifted characters or IME output can leave additional records while the window stays focused. The attachment should retire the same presses as the poll.
- evidence: read
- severity: low
- fix: packages/core/src/input/heldKeys.ts
- size: design
- cause: separate keyup matching in poll and attachment
- confidence: sure

## A scoped poll loses default prevention when an owned key is released outside it
- where: packages/core/src/input/keyAttachment.ts:137 (attachKeys.onFocusOut)
- scenario: Press Space on a focusable canvas host with Space in preventDefault, then move focus to a button outside the host while Space is held. Focusout drops the ownership record and the subsequent Space keyup on the button has no listener to prevent it. The attach options promise to prevent the owned press's release wherever it lands.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: suppression lifetime tied to scoped focus
- confidence: sure

## One keydown can be taken twice by a poll with overlapping attachments
- where: packages/core/src/input/heldKeys.ts:103 (createHeldKeys.press)
- scenario: Attach a poll to both window and a focused element and subscribe with a handler that consumes Space using take. The window capture listener records the press and calls the subscriber, which consumes it. The element's capture listener receives the same keydown and enqueues Space again because the subscriber just removed the first entry. One physical press should be available once.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyAttachment.ts, packages/core/src/input/keyState.ts
- size: function
- cause: no event deduplication across attachments
- confidence: sure

## Hovering inside a closed shadow tree publishes the ancestor's coordinates first
- where: packages/core/src/input/pointerArbiter.ts:133 (createArbiter.hear)
- scenario: Mount a publishing canvas inside a closed shadow root and a publishing ancestor around the host, with both sharing a store. During a hover move the document capture listener sees the ancestor and publishes its camera coordinates. The inner listener can see the actual surface and overwrites the store. A synchronous subscriber observes both positions on every move when only the inner coordinates should be published.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: publication before the innermost event path is visible
- confidence: sure

## Unmounting a publisher during its first notification leaves its pointer position behind
- where: packages/core/src/input/pointerArbiter.ts:123 (createArbiter.publish)
- scenario: Subscribe to the store and use React flushSync to remove the publishing component when the pointer first enters. The arbiter calls store.set before assigning owner, so the component cleanup removes its listeners but cannot clear the position it just published. The write then records the removed publisher as owner and the store retains its coordinates.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership recorded after synchronous subscriber notification
- confidence: sure

## An adopted publisher leaves stale coordinates and listeners until another pointer event
- where: packages/core/src/input/pointerArbiter.ts:149 (createArbiter.rehome)
- scenario: Publish a hover in a docked surface, then move that same element into a popout by adopting it without unmounting. With the mouse stationary and no other publisher receiving events, the old coordinates remain available to store readers and the old document keeps its move listener. The hook promises to clear publication when the surface moves between documents.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: design
- cause: adoption checked only while handling pointer events
- confidence: sure

## Escape checks a render snapshot after the active tool has already changed
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: With select as the initial tool, call setActive('hand') and trigger tool.resetToDefault in the same callback before React commits. Under ActiveToolContextProvider the tool node already reports hand via activeNow(), but api.active still says select. The reset reports itself inapplicable instead of switching back to select.
- evidence: read
- severity: low
- fix:
- size: line
- cause: live action eligibility reads the last committed active tool
- confidence: sure

## releaseDrop can snap back a child dropped inside its own container
- where: packages/core/src/layout/types.ts:296 (LayoutStrategy.releaseDrop)
- scenario: Give a container an inset dropRegion and a releaseDrop that returns [] to keep children from leaving it. Release a child inside the container body but outside that region with no other layout candidate. planRelease calls the source hook before resolving exits, so the child snaps back. The public contract describes this hook as handling a release outside every layout container and does not say it runs on an in-body release that no target takes.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/layout/release.ts
- size: function
- cause: public release trigger differs from the move action's trigger
- confidence: sure

## Files read

packages/core/src/icons.table.ts
packages/core/src/index.ts
packages/core/src/input/heldKeys.ts
packages/core/src/input/keyAttachment.ts
packages/core/src/input/keyState.ts
packages/core/src/input/pointerArbiter.ts
packages/core/src/input/useElementEffect.ts
packages/core/src/input/useKeyModifiers.ts
packages/core/src/input/useKeyState.ts
packages/core/src/input/usePublishPointer.ts
packages/core/src/kitSettings.ts
packages/core/src/kitSettingsSchema.ts
packages/core/src/layout/dropOps.ts
packages/core/src/layout/index.ts
packages/core/src/layout/sceneKey.ts
packages/core/src/layout/types.ts
packages/core/src/test-hook/createTestHook.ts
packages/core/src/test-hook/install.ts
packages/core/src/test-hook/types.ts
packages/core/src/test-hook/useTestHook.ts
packages/core/src/testing/BareCanvas.tsx
packages/core/src/testing/canvas.ts
packages/core/src/testing/canvasPixels.ts
packages/core/src/testing/matchMedia.ts
packages/core/src/tools/builtin/hand/createDragPanContribution.ts
packages/core/src/tools/builtin/hand/index.ts
packages/core/src/tools/builtin/hand/useHandTool.ts
packages/core/src/tools/builtin/index.ts
packages/core/src/tools/builtin/marquee.ts
packages/core/src/tools/builtin/throughChrome.ts
packages/core/src/tools/index.ts
packages/core/src/tools/overlayBinding.ts
packages/core/src/tools/useKeybindings.ts
packages/core/src/version.ts

<!-- done: 9 findings, files read: 34 -->
