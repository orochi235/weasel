## Key state listens for blur and visibility in the wrong document
- where: packages/core/src/input/keyState.ts:166 (createKeyState)
- scenario: A game host rendered in a same-origin popout passes its element ref to useKeyState. Keydown is heard in the popout, but blur and visibility listeners are installed on the opener. Switching away while a key is held can leave that key down when its release never reaches the host. The repository's canvas/popout.test.tsx exercises this cross-document mounting pattern.
- evidence: read
- severity: medium
- size: function
- cause: lifecycle listeners use ambient globals instead of the attachment's document
- confidence: sure

## A stopped keyup leaves the raw key poll stuck
- where: packages/core/src/input/keyState.ts:178 (createKeyState)
- scenario: Hold W on a window-scoped game, then focus an overlay which stops keyup propagation while W is still held. Releasing W in that overlay never reaches the window's bubble listener, so the game keeps moving until the next W release or window blur. The raw poll promises to see keys regardless of whether a binding claims them.
- evidence: read
- severity: medium
- size: line
- cause: raw keyboard tracking uses bubbling listeners
- confidence: sure

## A held drag can switch from the inner publisher to the outer publisher off both surfaces
- where: packages/core/src/input/usePublishPointer.ts:88 (usePublishPointer)
- scenario: Two nested surfaces share a pointer store and return different world positions. The outer surface mounts first, then the inner one mounts. A press inside the inner surface is tracked by both. Upon dragging outside both, the outer document listener runs first and marks the event published, so the inner surface loses the precedence it had for moves inside it.
- evidence: read
- severity: medium
- size: design
- cause: document listeners arbitrate by registration order rather than surface nesting
- confidence: sure

## A surface moved to another document stops publishing held moves outside itself
- where: packages/core/src/input/usePublishPointer.ts:95 (usePublishPointer)
- scenario: Move an existing mounted surface element into a same-origin popout using DOM adoption, then start a new drag there and move outside the element. heldPointers rehomes its tracking on the new press, but the publisher's document move listener remains on the original document. The pointer store stalls at the leave position until release.
- evidence: read
- severity: medium
- size: function
- cause: the document move listener is bound only when the element identity changes
- confidence: sure

## A synchronous pointer subscriber can make a publisher clear another writer's position
- where: packages/core/src/input/usePublishPointer.ts:50 (usePublishPointer)
- scenario: A store subscriber supplied by a host synchronously replaces a published position with its own constrained position. The store notifies before set returns, so the publisher reads back the subscriber's replacement and claims it as its own. Leaving the element or unmounting clears that replacement even though another writer set it.
- evidence: read
- severity: low
- fix: packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: ownership is inferred from the store after synchronous notifications
- confidence: sure

## Programmatic tool activation is missing when every tool is shortcut-free
- where: packages/core/src/tools/useKeybindings.ts:88 (useKeybindings)
- scenario: A canvas registers two tools whose definitions omit keybinding and leaves useKeybindings enabled. A button using the documented registry.trigger('tool.activate', { toolId }) path cannot activate either tool because the action only registers when a keyboard binding exists. Adding a shortcut to any tool makes the same trigger work for both.
- evidence: read
- severity: medium
- size: line
- cause: registration of a callable action depends on its default keyboard bindings
- confidence: sure

## Disposing an older probe registration can delete its replacement
- where: packages/core/src/test-hook/createTestHook.ts:29 (createTestHook)
- scenario: A demo registers a stable getter under one probe name, then registers that same getter again before disposing the first registration. The older disposer sees the same function reference and deletes the replacement, so the probe reads undefined while its newer registration is still live.
- evidence: read
- severity: low
- size: function
- cause: the callback identity is reused as the registration identity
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

<!-- done: 7 findings, files read: 31 -->
