# Findings: core_2

## Middle-drag pan contribution has no target, so an exclusive chrome claim bars it
- where: packages/core/src/tools/builtin/hand/createDragPanContribution.ts:19 (panEntry)
- scenario: with the `view` preset, a middle-button drag starting on a selection handle, a measurement or a diagram port (chrome that holds an exclusive claim) does not pan. The claim bars every binding whose target does not consult the hit, and the chrome's own binding is a primary drag, so nothing takes the press. The docstring promises a pan "under any tool and with any modifier held". The hand tool solved the same problem with `target: THROUGH_CHROME`; the contribution never got it.
- evidence: read (hand tool comment and THROUGH_CHROME doc; CHANGELOG 5693 on exclusive claims barring non-consulting targets)
- severity: medium
- fix: packages/core/src/tools/builtin/hand/createDragPanContribution.ts
- size: line
- cause: spec missing `target: THROUGH_CHROME`
- confidence: likely

## A Meta release learned only from event flags leaves keys pressed under Cmd stuck down
- where: packages/core/src/input/keyState.ts:96 (reconcile) vs :150 (onKeyUp)
- scenario: on macOS, Cmd is held and S is pressed (no keyup ever comes for S). If the Meta keyup itself never reaches this listener, for example because a handler upstream stopped propagation of it, the next key event shows `metaKey: false`. `reconcile` then drops MetaLeft/MetaRight, but only `onKeyUp` for a Meta code purges the non-modifier codes. So `isDown('KeyS')` stays true until blur. The two paths that learn "Meta is up" do different things.
- evidence: read
- severity: low
- size: function
- cause: meta-purge only on Meta keyup, not on flag-reconciled meta release
- confidence: likely

## While a pointer is held on the element, every other pointer's document moves are published as this view's pointer
- where: packages/core/src/input/usePublishPointer.ts:69 (onDocMove), :52 (onLeave)
- scenario: a touch is held on the canvas, and a mouse (or a second touch) moves over the page outside it. `held.count() > 0`, so `onDocMove` publishes the mouse's position into the pointer store as this view's pointer. When the hovering mouse leaves the element, `onLeave` sees a held count above 0 and publishes instead of clearing. The pointer in the store jumps between the two devices. It should follow only the pointer ids that are held.
- evidence: read
- severity: low
- size: function
- cause: held count checked, not the event's pointerId
- confidence: likely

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
packages/core/src/layout/index.ts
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

<!-- done: 3 findings, files read: 29 -->
