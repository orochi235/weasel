## Releasing Meta drops every held key on Windows and Linux too, where keyups do arrive
- where: packages/core/src/input/keyState.ts:156 (createKeyState → attach → onKeyUp)
- scenario: on Windows, a game polls `isDown('KeyW')` while the player holds W and taps the Windows key (or Super on Linux) → on the Meta keyup every non-modifier code is removed, so W reads as up while still physically held; no autorepeat brings it back while other keys are held. The workaround is for macOS's missing keyups under Cmd only, but it runs on every platform.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: macOS-only workaround not gated by platform
- confidence: likely

## Keys reporting an empty `code` collapse into one entry
- where: packages/core/src/input/keyState.ts:136 (createKeyState → attach → onKeyDown)
- scenario: virtual and IME keyboards (Android Chrome, for one) send keydown with `code: ''`. Two such keys held at once share the `''` entry: the second press leaves `down` holding the first key's `key`, so `isKeyDown(second)` is false, and the first keyup removes both. `take('')` also merges their presses.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: function
- cause: map keyed by `code` with no fallback for an empty code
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

<!-- done: 2 findings, files read: 29 -->
