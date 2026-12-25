## Element-scoped key polling can stay down when its iframe loses focus
- where: packages/core/src/input/keyState.ts:166 (createKeyState.attach)
- scenario: Attach to a focused game host inside a same-origin iframe from the parent React tree. Hold a movement key and switch to another window. Blur and visibility listeners are installed on the parent's globals, so an iframe blur can leave movement held when the corresponding keyup is missed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: lifecycle listeners use ambient globals instead of the target's document and window
- confidence: likely

## Releasing an owned key in a text field still cancels its keyup
- where: packages/core/src/input/keyState.ts:158 (createKeyState.attach)
- scenario: A window-scoped game poll owns Space. Type a space in an editable control that checks defaultPrevented in a keyup handler. The poll skips the editable keydown but claims the keyup even though it never owned the press. It should update its held state without claiming the editable event.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release bookkeeping and default prevention share an unconditional keyup path
- confidence: sure

## Captured drags leave a stale pointer after release outside the surface
- where: packages/core/src/input/usePublishPointer.ts:66 (usePublishPointer)
- scenario: Press on a surface that captures the pointer, drag outside, and release. Captured moves still target the surface, so they remove the outside flag even though the point is physically outside. The held-set subscriber then skips cleanup. A later pointerleave can repair this on browsers that deliver one, but the release itself leaves the stale position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: outside tracking uses event targeting under capture
- confidence: likely

## A code-less key can stay down after its key value changes before release
- where: packages/core/src/input/keyState.ts:67 (idOf)
- scenario: A virtual keyboard reports an empty code and a key of "!" on Shift+1. Release Shift before releasing the digit, which now reports "1". The release deletes the entry for "1" and isKeyDown("!") remains true until a lifecycle reset.
- evidence: read
- severity: low
- fix:
- size: function
- cause: code-less keyup assumes the same logical key value as keydown
- confidence: likely

## Same-position updates cannot transfer ownership between pointer publishers
- where: packages/core/src/input/usePublishPointer.ts:49 (usePublishPointer)
- scenario: Two publishers with the same camera coordinates and null view IDs share a provider. An outside drag from A publishes a point, then a move on B publishes that same world point. The store deduplicates B's value and B never becomes its owner. Releasing A outside clears B's pointer even though B published most recently.
- evidence: read
- severity: medium
- fix: packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: publisher ownership is inferred from changes in the position value
- confidence: sure

## Pointer cancellation inside the element leaves a touch position published
- where: packages/core/src/input/usePublishPointer.ts:78 (usePublishPointer)
- scenario: Move a held touch inside the surface and let the browser cancel the gesture for scrolling. The held tracker removes the pointer before the terminating pointerleave. Cleanup currently relies on that leave reaching the element because the held subscriber only processes already-outside pointers. If the surface is reparented during the browser gesture and the original boundary event misses it, the canceled touch remains the paste point.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancel is treated as an ordinary release and never directly clears the position
- confidence: likely

## Rotated drop-region callbacks are documented in the wrong frame
- where: packages/core/src/layout/types.ts:178 (LayoutStrategy)
- scenario: Define a dropRegion covering the leading half of a rotated container using the promised upright frame. The drop picker passes bounds from the rotated pose's world AABB and subtracts that AABB's origin from the world point. The region stays aligned to world axes, so the drop can land outside the half the author intended or reject a point inside it.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/container.ts
- size: function
- cause: the blanket frame contract conflicts with the drop hit-test path
- confidence: sure

## Core's entry documentation points to a function exported by Editing
- where: packages/core/src/index.ts:16 (package documentation)
- scenario: Follow the core entry's non-rect pose instructions and import snapBackOrDelete from the package being documented. The named import fails because the function is exported from @weasel-js/editing. The example needs to identify the package that supplies the behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation references an editing export without its package
- confidence: sure

## A density listener can run indefinitely when it rearms the same query
- where: packages/core/src/testing/matchMedia.ts:27 (makeMatchMedia.fire)
- scenario: Fire a resolution query while testing watchDevicePixelRatio with the same devicePixelRatio, such as when simulating a delayed notification after zooming away and back. The watcher removes and re-adds its callback for the same query. The live Set iterator visits the newly appended callback indefinitely, so the test hangs. A browser dispatch does not recursively deliver one event to the replacement registration.
- evidence: read
- severity: low
- fix:
- size: line
- cause: dispatch iterates a live listener set that callbacks can mutate
- confidence: sure

## Files read

packages/core/src/icons.table.ts
packages/core/src/index.ts
packages/core/src/input/keyState.ts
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

<!-- done: 9 findings, files read: 31 -->
