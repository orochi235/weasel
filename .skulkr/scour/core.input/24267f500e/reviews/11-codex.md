## A sibling hover can override publication from the surface holding the drag
- where: packages/core/src/input/usePublishPointer.ts:88 (usePublishPointer)
- scenario: Press in surface A, then move over surface B without capture, with both sharing a store. B publishes in its element listener. A's document listener sees that the event already reached the store and skips its own publication, even though A is still held. On the next move over plain DOM the same drag switches back to A. A drag consumer polling the store can receive coordinates in B's unrelated camera while the drag remains owned by A.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: hover claims the event before the held publisher
- confidence: likely

## Equal coordinates prevent pointer ownership from moving between surfaces
- where: packages/core/src/input/usePublishPointer.ts:49 (usePublishPointer)
- scenario: With a shared store and nested publishers mapping to the same world point and null view ID, move from the outer surface into the inner one at that same mapped position. The inner publishes first but the store suppresses the equal write, so the outer still owns it. Unmounting the inner leaves the stale position, and unmounting the outer can clear the inner's position. The latest successful locator should own cleanup even if the coordinates are equal.
- evidence: read
- severity: medium
- fix: packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: publication ownership tied to value changes
- confidence: sure

## An element-scoped key poll clears held keys when focus moves to a slotted child
- where: packages/core/src/input/keyState.ts:170 (createKeyState)
- scenario: Attach to a shadow-tree wrapper around a slot. Hold a movement key on a focusable child of the wrapper, then Tab to a focusable light-DOM child assigned to the slot. The wrapper continues to receive the slotted child's keyboard events through the composed path, but contains() returns false for the new focus target and clears the movement key prematurely.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: focus containment uses the light DOM tree
- confidence: likely

## Key state can stay held when an iframe window loses focus
- where: packages/core/src/input/keyState.ts:180 (createKeyState)
- scenario: A host calls attach(iframe.contentWindow) for a same-origin preview, presses ArrowLeft there, then switches away and releases it. The preview window can blur without the host window blurring. The listeners for blur and visibility are on the host globals, so the poll can keep returning ArrowLeft until another release path runs.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release listeners use ambient window and document
- confidence: sure

## The layout hook contract describes a different frame from the one hit-test hooks receive
- where: packages/core/src/layout/types.ts:178 (LayoutStrategy)
- scenario: Define a dropRegion for the left half of a turned rectangular container using the documented upright dimensions. rankedContainers calls dropRegion before containerView, passing the rotated pose's world AABB and testing world-aligned offsets. The selectable half stays aligned with the world axes even as the container turns. The blanket upright-frame guarantee does not describe this hook.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/container.ts
- size: function
- cause: hit testing precedes the strategy frame conversion
- confidence: sure

## The contains fallback documentation gives the wrong boundary for a turned container
- where: packages/core/src/layout/types.ts:229 (LayoutStrategy.contains)
- scenario: Omit contains for a turned rectangle and release over a corner of its world AABB outside the turned body. The documented axis-aligned test predicts a hit. poseHoldsPoint maps the point into the upright view before testing its bounds, so the drop misses.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale fallback documentation
- confidence: sure

## The core entry point's custom-origin example omits the package that supplies its helper
- where: packages/core/src/index.ts:16 (package documentation)
- scenario: Follow the core entry point's instructions to pass an OriginProjection via snapBackOrDelete. Importing the named helper from the documented package fails because the helper is exported by @weasel-js/editing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: package split left the example unqualified
- confidence: sure

## Disposing an older probe registration can remove the current registration
- where: packages/core/src/test-hook/createTestHook.ts:29 (createTestHook.registerProbe)
- scenario: Two mounting features register the same named probe with the same shared callback, then the first feature unmounts. Its disposer sees that the current function is identical and deletes the second registration. The second feature's probe should remain until its own disposer runs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback identity stands in for registration identity
- confidence: sure

## Test snapshots expose the scene's own typed-array payloads
- where: packages/core/src/test-hook/createTestHook.ts:14 (createTestHook.getScene)
- scenario: A canvas stores a typed-array payload and a test modifies the array from getScene to prepare an expected snapshot. sharedJSON returns the scene's array and development freezing skips typed arrays, so the write changes the live payload without an operation or notification. The regular scene snapshot copies typed arrays.
- evidence: read
- severity: medium
- fix: packages/core/src/test-hook/types.ts
- size: line
- cause: internal shared serialization used for public snapshots
- confidence: sure

## Removing the last default shortcut also removes imperative tool activation
- where: packages/core/src/tools/useKeybindings.ts:88 (useKeybindings)
- scenario: Mount a canvas whose tools omit keybinding and invoke the documented registry.trigger('tool.activate', { toolId }) for a valid target. The hook never registers the action, so the call cannot activate the tool. Adding an unrelated tool shortcut makes the same trigger work.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: action registration conditional on default bindings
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
<!-- done: 10 findings, files read: 31 -->
