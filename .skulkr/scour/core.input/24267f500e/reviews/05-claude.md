## Middle-drag pan binding has no chrome-reading target, so an exclusive affordance claim bars it
- where: packages/core/src/tools/builtin/hand/createDragPanContribution.ts:18 (panEntry)
- scenario: with the `view` preset (which installs `createMiddleDragPanContribution`), middle-drag starting on a ruler guide (`guides/src/rulers/hit.ts:69`), a diagram waypoint or edge end, a HUD element, or any other layer whose hit is `strength: 'exclusive'`. Per `docs/taxonomy.md` ("an exclusive claim bars every binding whose `target` doesn't consult the affordance"), the binding's spec `{ kind: 'drag', button: 'middle', mods: ANY_MODS }` has no `target`, so it is barred, and the chrome's own bindings are primary-button, so nothing pans. The doc promises it pans "under any tool". The hand tool's binding has the same purpose and sets `target: THROUGH_CHROME` for exactly this reason (`throughChrome.ts` doc). It should pan over document chrome, as the hand does.
- evidence: read
- severity: medium
- fix: packages/core/src/tools/builtin/hand/createDragPanContribution.ts
- size: line
- cause: missing `target: THROUGH_CHROME` on the pan spec
- confidence: likely

## KeyState folds every key with an empty `code` into one entry
- where: packages/core/src/input/keyState.ts:133 (attach → onKeyDown)
- scenario: Android soft keyboards and IME composition send keydown with `code: ''` (key `'Unidentified'`/`'Process'`, keyCode 229). All of them share the `''` entry in `down`/`codeSet`/`presses`: a second key held reads as no change, and the first keyup clears both, so `isDown`/`isKeyDown` are wrong while two such keys are held. Codeless events should be ignored, or kept by key.
- evidence: read
- severity: low
- size: line
- cause: no guard for an empty `KeyboardEvent.code`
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
