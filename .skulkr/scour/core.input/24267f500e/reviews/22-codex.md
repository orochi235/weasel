## A closed shadow surface publishes an outer camera position before its own on every move
- where: packages/core/src/input/pointerArbiter.ts:133 (hear)
- scenario: Put a publisher inside a closed shadow root nested under another publisher sharing the store, with different cameras. Move an unpressed pointer over the inner surface. The document capture listener sees only the outer publisher in the composed path and immediately publishes it. The inner capture listener then publishes the inner value. Store subscribers see a spurious outer position on every move even though the pointer stays over the same innermost surface.
- evidence: read
- severity: medium
- size: design
- cause: immediate publication before shadow-local arbitration
- confidence: sure

## Adopting the only pointer publisher leaves the old position readable in the new document
- where: packages/core/src/input/pointerArbiter.ts:149 (rehome)
- scenario: Publish a hover from a canvas, then move that same mounted element into a popout without remounting the hook. With no other publishers in the popout, moving the pointer over the popout's chrome leaves the old world position in the store. Only the old document has a move listener and the new one is registered once the publisher itself hears an event or the old document hears another move. A store reader can still paste at the old canvas position after the documented adoption clear.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: design
- cause: adoption detection depends on input from already watched targets
- confidence: likely

## Repeating a code-less key after Shift changes leaves its original value stuck down
- where: packages/core/src/input/heldKeys.ts:94 (press)
- scenario: On a keyboard that reports no code, hold Shift and the 1 key to get `!`, let go of Shift, let the 1 key autorepeat as `1`, then release it as `1`. Both values are recorded as separate held keys, and the final exact-match release deletes only `1`. The poll still answers true for `isKeyDown('!')` after the physical key is up. The code-less keyup tests already exercise this Shift-induced value change without the intervening repeat.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyAttachment.ts
- size: design
- cause: code-less repeat keyed by its new character
- confidence: sure

## Releasing a key poll during keydown leaves that event's default-prevention claim live
- where: packages/core/src/input/keyAttachment.ts:62 (createPresses.drop)
- scenario: Attach a poll owning Space and call its documented `release()` from a synchronous subscriber when Space goes down, such as when the key closes the mode that owned it. The capture listener records a claim and notifies the subscriber. Release clears the held state and the press map, but the bubble listener still finds the old claim in the event map and prevents the keydown. The eventual keyup is left alone because its press was dropped.
- evidence: read
- severity: low
- size: function
- cause: event claims survive the press reset
- confidence: sure

## A synchronous tool switch makes Escape compare against the previous render
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: With Select as the default and active tool, trigger `tool.activate` for Hand and then trigger `tool.resetToDefault` synchronously before React commits. The active-tool store has already switched to Hand, but the Escape target callback sees the last rendered `api.active` of Select and declines the reset. The immediate action should return the live tool to Select.
- evidence: read
- severity: medium
- size: line
- cause: action guard reads the render snapshot
- confidence: sure

## Unmounting a publisher during its first position notification leaves its position in the store
- where: packages/core/src/input/pointerArbiter.ts:123 (publish)
- scenario: Subscribe to the shared pointer store and synchronously remove a transient surface on its first published position, for example by closing it with a synchronous React commit from the subscriber. The store notifies inside `set`, before the arbiter assigns the owner. The surface cleanup sees no ownership to clear. After it finishes, the arbiter assigns ownership to the removed surface, leaving the position readable after unmount.
- evidence: read
- severity: medium
- size: function
- cause: ownership recorded after synchronous notification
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
