## A Meta keyup releases every non-modifier key on all platforms, not only macOS
- where: packages/core/src/input/keyState.ts:153 (attach → onKeyUp)
- scenario: on Windows or Linux, a game holds `KeyW` to walk and the player taps the Windows/Super key (`MetaLeft`). The keyup for `MetaLeft` removes `KeyW` from `down`/`codeSet`, so `isDown('KeyW')` reads false while W is still physically held. Only autorepeat keydowns put it back, and there are none when the OS opens its start menu. The workaround is only needed where macOS swallows keyups under Cmd. Elsewhere the real keyup still arrives, so the drop is unnecessary.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: macOS-only workaround applied unconditionally
- confidence: likely

## While any pointer is held on the element, the document-move listener publishes every other pointer's position
- where: packages/core/src/input/usePublishPointer.ts:69 (onDocMove)
- scenario: a touch is held on the canvas (held.count() = 1) while a mouse or a second pen hovers elsewhere on the page. `onDocMove` checks only `held.count() > 0`, not whether `e.pointerId` is one of the held pointers. Every hover move outside the element gets published to the pointer store as if it were over this view. What should happen: only the held pointer's out-of-element moves are published.
- evidence: read
- severity: low
- fix: packages/core/src/input/usePublishPointer.ts, packages/gestures/src/ui/heldPointers.ts (expose has(id))
- size: function
- cause: held count used instead of held pointer ids
- confidence: likely

## After install.ts hot-reloads, a stale `window.__weaselTest` blocks every new canvas from installing a hook
- where: packages/core/src/test-hook/install.ts:24 (installTestHookIfRequested)
- scenario: dev server with `?test=1`, and `install.ts` (or a module that re-evaluates it) is hot-replaced. The new module instance starts with an empty `live`, but `window.__weaselTest` still holds the old instance's hook. `window.__weaselTest !== live[0]` (undefined), so every canvas that remounts is refused. Until a full reload, the global answers for an unmounted canvas, whose `getScene` reads stale refs. What should happen: a hook the module does not recognize as foreign should be replaceable, for example by keeping the `live` list on `window`.
- evidence: read
- severity: low
- fix: packages/core/src/test-hook/install.ts
- size: function
- cause: module-local registry vs global slot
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
