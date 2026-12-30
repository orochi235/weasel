## A missed modifier release leaves code-less modifiers held
- where: packages/core/src/input/heldKeys.ts:64 (reconcile)
- scenario: A code-less Shift keydown is recorded for a virtual keyboard. Its keyup is missed, then the next ordinary key event arrives with shiftKey false. modifiers().shift becomes false, but isKeyDown('Shift') keeps returning true because reconciliation only removes ShiftLeft and ShiftRight.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: modifier cleanup uses physical codes only
- confidence: sure

## A window-scoped key poll intercepts text entry in a closed shadow root
- where: packages/core/src/input/keyAttachment.ts:108 (attachKeys)
- scenario: Attach to window with preventDefault containing Space, then type a space in a textarea inside a custom element's closed shadow root. The outer listener sees the host as the event target and cannot descend through its shadowRoot, so it records Space as held and prevents insertion. skipInEditable should leave that input alone.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/eventElement.ts
- size: design
- cause: closed shadow roots hide the focused editable from the outer listener
- confidence: sure

## A nested pointer update can lose its owner during teardown
- where: packages/core/src/input/pointerArbiter.ts:95 (clearOwner)
- scenario: A shared pointer store subscriber responds to a null value by synchronously dispatching a pointermove on another attached surface, for example in a test driving a surface handoff. The nested move writes a position and registers its owner. The outer clearOwner then overwrites that owner with null, so unmounting the new surface leaves its position in the store.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: ownership cleared after synchronous notification
- confidence: sure

## One hover move inside a closed shadow root publishes two different views
- where: packages/core/src/input/pointerArbiter.ts:136 (hear)
- scenario: Attach a publisher to a custom element and another to a surface inside its closed shadow root, both using the same pointer store. Hover the inner surface. Document capture first publishes the host's coordinates, then inner capture publishes the inner coordinates for that same move. A store subscriber sees a spurious host view on every move even though the inner surface wins throughout.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: store writes happen before all capture listeners can identify the innermost surface
- confidence: sure

## A surface removed during pointer notification leaves its position in the store
- where: packages/core/src/input/pointerArbiter.ts:123 (publish)
- scenario: A subscriber synchronously removes the surface that just published, for example a transient canvas dismissed with flushSync when the pointer first enters it. Cleanup runs during store.set, while ownership still refers to an earlier version or is null. Once cleanup returns, publish records the detached publisher as owner. With no surfaces left, its last position remains in the store.
- evidence: read
- severity: low
- fix:
- size: function
- cause: publication assigns ownership after teardown can run
- confidence: sure

## Escape uses the rendered tool after a synchronous tool switch
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: With the default tool currently rendered, a caller switches to Hand and triggers tool.resetToDefault before React commits the next render. ToolsApi.activeNow already reports Hand in an active-tool scope, but the reset action compares the target with api.active and refuses the trigger as already satisfied. The reverse sequence can consume an Escape for a reset that was already done.
- evidence: read
- severity: low
- fix:
- size: line
- cause: action availability reads the rendered tool instead of the live tool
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
