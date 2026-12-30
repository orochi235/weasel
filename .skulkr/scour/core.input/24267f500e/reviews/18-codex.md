## A pointer move in one document can borrow a held pointer from another
- where: packages/core/src/input/pointerArbiter.ts:101 (speaker)
- scenario: Mount publishers sharing one store in two same-origin documents, such as a canvas and an iframe. A move in the iframe with the same pointer ID as a hold in the parent is passed to the parent's hold tracker. If the buttons match, the parent can win and interpret iframe-relative client coordinates with its own camera. If they do not, the move can retire the parent's hold. Holds should only compete with or be settled by events in their own document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold lookup ignores the event document
- confidence: sure

## A store subscriber can unmount a publisher and leave its position behind
- where: packages/core/src/input/pointerArbiter.ts:122 (publish)
- scenario: A pointer-store subscriber synchronously removes the hovered surface with React flushSync on its first pointer move. The cleanup runs during store.set, before publish records ownership. Cleanup therefore cannot clear the value just written, and publish records the removed surface as owner after cleanup has finished. With the surface gone, its pointer position should clear.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ownership is installed after subscribers are notified
- confidence: sure

## A changed code-less key value on repeat can leave the original key held
- where: packages/core/src/input/heldKeys.ts:96 (press)
- scenario: On a keyboard that supplies keyCode but no code, hold Shift+1, release Shift, then let the held digit autorepeat before releasing it. The repeat adds a second entry for 1 alongside the original !. The digit's keyup finds the exact 1 entry and leaves ! down even though the physical key is up. The poll should retain only the key value from the initial press and retire it on release.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyAttachment.ts
- size: function
- cause: repeat tracking uses the current key value as identity
- confidence: likely

## A hover over a closed shadow tree briefly publishes using the outer camera
- where: packages/core/src/input/pointerArbiter.ts:133 (hear)
- scenario: Put a publishing surface inside a closed shadow root whose host also publishes into the same store. On an unheld move over the inner surface, the document capture listener sees the host and immediately publishes its coordinates. The inner capture listener then publishes again in the inner camera. A synchronous store subscriber sees the outer view on every such move even though only the inner surface should speak for the hover.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: publication occurs before the event reaches the listener that can see the inner surface
- confidence: sure

## A publisher joining a shared hold misses its release off the surface
- where: packages/core/src/input/pointerArbiter.ts:175 (add)
- scenario: While the canvas dispatcher holds a pointer, replace the pointer store supplied to the same mounted canvas. The new publisher shares the dispatcher's existing heldPointers tracker and publishes subsequent moves outside the canvas. Its own press watcher never saw the pointerdown, so releasing off the canvas clears the underlying hold but leaves the last off-canvas position in the replacement store.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/heldPointers.ts
- size: design
- cause: an inherited hold and its release watcher have different lifetimes
- confidence: sure

## Escape can read the previous tool after a tool change in the same event
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: With Select as the default and currently rendered tool, a command handler calls tools.setActive('pen') and then triggers tool.resetToDefault before React commits. The tool API already reports Pen through activeNow(), but the Escape action reads api.active, concludes Select is already active, and declines the reset. The inverse sequence can consume a reset after the tool has already returned to Select.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the action checks a render snapshot instead of the current tool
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
