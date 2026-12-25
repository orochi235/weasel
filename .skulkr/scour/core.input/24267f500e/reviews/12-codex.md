## A held pointer stops publishing outside when the move targets the document
- where: packages/core/src/input/usePublishPointer.ts:88 (onDocMove)
- scenario: Start a drag on a publishing canvas and move outside it. An outside element that stops pointermove propagation prevents the document bubble listener from seeing the move, so the world position freezes during the drag despite the capture-phase hold tracker still recognizing that pointer.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: outside moves depend on document bubbling
- confidence: sure

## Identical positions leave the previous surface in charge of clearing the pointer
- where: packages/core/src/input/usePublishPointer.ts:50 (publish)
- scenario: Mount two publishers with the same camera and null view IDs under one provider, then move over the second at a position equal to the first's stored position, for example after replacing the first with an overlapping surface before its cleanup. The store ignores the identical data, so the second cannot claim it. The first publisher's cleanup then clears the second publisher's current hover.
- evidence: read
- severity: medium
- fix: packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: value equality doubles as ownership
- confidence: sure

## Scoped key state misses window blur and visibility changes in an iframe
- where: packages/core/src/input/keyState.ts:165 (attach)
- scenario: A parent mounts a key-state target into a same-origin iframe with a React portal. Press a movement key inside, switch applications while the iframe keeps its focused element, and release the key outside the browser. The listener is on the parent window rather than the target's window and does not directly observe the iframe's blur, so a held key can survive focus loss.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts
- size: function
- cause: ambient window and document used for target lifecycle
- confidence: likely

## Pointer capture can keep an outside release published
- where: packages/core/src/input/usePublishPointer.ts:66 (onMove)
- scenario: A touch starts on a publishing surface and is implicitly captured there. Move outside its bounds and release there. The captured move still targets the element and removes the pointer from outside, so the held-pointer release cannot clear it. A subsequent boundary event can eventually clear it, but until then release listeners can read an outside drop point as current.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: captured target used as location
- confidence: sure

## An editable key release can suppress a default the key state never claimed
- where: packages/core/src/input/keyState.ts:158 (onKeyUp)
- scenario: A window-scoped game poll owns Space with preventDefault and has editable skipping enabled. Press and release Space in a text input. The keydown is skipped, but the keyup is default-prevented and arrives canceled at other window listeners even though the poll did not claim the press. Release bookkeeping and default prevention need separate decisions.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: unconditional keyup cancellation
- confidence: sure

## Tools without shortcuts lose imperative tool activation
- where: packages/core/src/tools/useKeybindings.ts:88 (useKeybindings)
- scenario: Mount a SceneCanvas with custom tools whose ToolDefs omit keybinding, then call the documented registry.trigger('tool.activate', { toolId }) on that scope. The action was never registered, even though the same trigger works if any unrelated tool has a shortcut.
- evidence: read
- severity: medium
- fix: packages/core/src/tools/useKeybindings.ts
- size: line
- cause: action registration conditional on default bindings
- confidence: sure

## Escape can keep the default from a replaced tools takeover
- where: packages/core/src/tools/useKeybindings.ts:64 (useKeybindings)
- scenario: Pass one consumer ToolsApi to SceneCanvas, then replace it with a different tool set whose starting active tool has a different ID. After selecting a second tool in the replacement set, Escape still targets the first set's initial ID. If the replacement has no such ID, Escape does nothing.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useToolKeybindings.ts
- size: design
- cause: a single mount snapshot spans all takeover APIs
- confidence: sure

## Disposing an older registration can remove a newer registration of the same probe
- where: packages/core/src/test-hook/createTestHook.ts:29 (registerProbe)
- scenario: Register a named test probe twice with the same stable getter, as when setup runs again before old teardown. Dispose the first registration. The second probe disappears because the disposer compares getters, so it cannot distinguish the two registrations.
- evidence: read
- severity: low
- fix: packages/core/src/test-hook/createTestHook.ts
- size: function
- cause: callback identity used as registration identity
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

<!-- done: 8 findings, files read: 31 -->
