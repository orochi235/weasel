## A code-less release can leave the attachment tracking a finished press
- where: packages/core/src/input/keyAttachment.ts:54 (createPresses.up)
- scenario: A virtual keyboard supplies no code and sends keydown for ! and keyup for 1 after Shift is released, the case documented by KeyState.attach. HeldKeys retires the press via its fallback but createPresses keeps the old entry until focus loss or explicit release. Repeating this pattern with different composed characters retains obsolete entries throughout a long-lived attachment.
- evidence: read
- severity: low
- fix: packages/core/src/input/heldKeys.ts
- size: function
- cause: held keys and attachment use different release matching
- confidence: sure

## Removing a publisher during its store notification leaves its position behind
- where: packages/core/src/input/pointerArbiter.ts:126 (createArbiter.publish)
- scenario: A pointer store subscriber synchronously unmounts the publishing surface when it first receives a position, for example through React flushSync. Teardown sees no owner for that write because publish assigns it only after store.set returns. The store keeps the removed surface's position, and the outer publish assigns ownership to the already-removed publisher.
- evidence: read
- severity: medium
- fix: packages/core/src/input/pointerArbiter.ts
- size: function
- cause: ownership assigned after synchronous subscriber notification
- confidence: sure

## One hover move can publish two different surfaces across a closed shadow boundary
- where: packages/core/src/input/pointerArbiter.ts:139 (createArbiter.hear)
- scenario: Put a publishing surface in a closed shadow root inside a second publishing surface sharing the store. Hover over the inner surface with no buttons down. Document capture sees the outer surface and publishes its coordinates, then the inner listener sees the inner surface and publishes again. A synchronous subscriber sees a move in the outer camera on every inner move, although the innermost surface is the one that should speak for that pointer.
- evidence: read
- severity: medium
- fix: packages/core/src/input/pointerArbiter.ts
- size: design
- cause: publication occurs before capture reaches the best-informed listener
- confidence: sure

## An old-document release can republish after a surface moves to a popout
- where: packages/core/src/input/pointerArbiter.ts:162 (createArbiter.ended)
- scenario: Press and move over a surface, then adopt it into a same-origin popout while the mouse is held. Release in the original document before either surface receives another move. The old-document release listener hit-tests the new document with the old document's client coordinates. If a surface in the popout covers those coordinates, the release publishes a point there and retains the old press's ownership. Moving the surface to another document is supposed to clear the publication.
- evidence: read
- severity: medium
- fix: packages/core/src/input/pointerArbiter.ts
- size: function
- cause: release processing skips the owner-document check
- confidence: sure

## Escape can skip the reset after a synchronous tool switch
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: In a canvas with a scoped active-tool node, start on the default tool, activate another tool through the registry, and dispatch Escape before React commits the changed active tool. The tool node's snapshot already names the new tool, but api.active still equals the default from the last render, so the reset reports itself inapplicable. The active tool at dispatch time should determine whether there is anything to reset.
- evidence: read
- severity: low
- fix: packages/core/src/tools/useKeybindings.ts
- size: line
- cause: rendered tool id used for a live action eligibility decision
- confidence: sure

## The releaseDrop contract omits releases over containers that reject the drop
- where: packages/core/src/layout/types.ts:296 (LayoutStrategy.releaseDrop)
- scenario: Drag a child over a full layout container whose getDropTargets returns an empty array. With no other taker, runDropPass calls releasePass, which invokes the source's releaseDrop and can snap the child home. The public contract says the hook is for releases outside every layout container, so a strategy author following it would not expect its return value to control this drop inside a layout container.
- evidence: read
- severity: low
- fix: packages/core/src/layout/types.ts
- size: line
- cause: contract describes geometry where implementation checks acceptance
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

<!-- done: 6 findings, files read: 34 -->
