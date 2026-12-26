## An autorepeat can claim a browser shortcut that the original press left alone
- where: packages/core/src/input/keyState.ts:93 (createClaims.press)
- scenario: Configure ArrowLeft in preventDefault, hold Ctrl and press Left, then release Ctrl while continuing to hold Left. The first Left press is left to the browser, but the next repeat claims it and its release. Ownership should follow the original press.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: ownership recomputed on repeat
- confidence: sure

## An editable press becomes a held canvas key after focus moves
- where: packages/core/src/input/keyState.ts:240 (createKeyState)
- scenario: Hold Space in an input and click the canvas without releasing Space. The window-wide poll skips the original keydown, then records Space as down and can suppress scrolling when a repeat lands on the canvas. A press skipped in an editable should stay skipped until release.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: autorepeat can introduce a skipped press
- confidence: sure

## The outer publisher can take over a drag from a nested shadow-tree surface
- where: packages/core/src/input/usePublishPointer.ts:71 (createArbiter.speaker)
- scenario: Mount a publishing workspace first, then mount a client canvas inside a shadow root on its descendant. A press inside the canvas reaches both held trackers. On the move, the workspace wins because its DOM contains() does not cross the shadow root, so the store uses the outer camera despite the inner surface holding the drag.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: DOM ancestry used for composed nesting
- confidence: sure

## A hover can be lost on the first move after a missed release
- where: packages/core/src/input/usePublishPointer.ts:108 (createArbiter.listen)
- scenario: Mount B before A, then start a drag on A and release outside the document without delivering pointerup or blur. Return over B with buttons zero. The shared document publisher listener installed by B runs before A's hold tracker and routes the move to A. The press-end handler then clears A, leaving a stationary pointer over B with no position.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: capture listener order can route before hold reconciliation
- confidence: sure

## Escape accepts an ambient entry as a default tool and throws
- where: packages/core/src/tools/useKeybindings.ts:114 (useKeybindings)
- scenario: Supply the id of an ambient entry as defaultTool on a canvas with an active registry tool. Escape accepts the id through ToolsApi.has, which includes ambient entries, then tool.resetToDefault calls setActive, which throws for any id outside the registry. Escape should fall through when there is no activatable default.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: presence checked against a wider set than activation permits
- confidence: sure

## A removed and re-added listener still fires in the same media-query dispatch
- where: packages/core/src/testing/matchMedia.ts:30 (makeMatchMedia.fire)
- scenario: Register A then B on one list. Have A remove B and add B again during fire(). The snapshot contains the old B, and the live set contains the new B under the same function identity, so the double calls B during this dispatch. The old registration should be skipped and the new one should wait for the next dispatch.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: snapshot tracks callbacks instead of their registrations
- confidence: sure

## Layout arrival and departure describe the wrong coordinate frame
- where: packages/core/src/layout/types.ts:126 (LayoutArrival), packages/core/src/layout/types.ts:254 (LayoutStrategy.arrive), packages/core/src/layout/types.ts:269 (LayoutStrategy.depart)
- scenario: A strategy for a 90-degree rotated container returns a child pose in scene-world coordinates, as LayoutArrival's field comment directs. The layout pass treats the result as an upright strategy pose and transforms it to world again. The child lands at the wrong position or angle. The hook-specific input comments also call the upright child poses world poses.
- evidence: read
- severity: medium
- fix: none
- size: line
- cause: hook-specific docs contradict the layout strategy frame contract
- confidence: sure

## A publisher can keep processing old-document moves after adoption
- where: packages/core/src/input/usePublishPointer.ts:71 (createArbiter.speaker)
- scenario: During a drag, adopt the publishing element into a same-origin iframe while the pointer is still over the original document. On a subsequent old-document move with a button held, the publishing listener still sees the former hold and sends old-document client coordinates to the element's new camera. The element's rehome callback cannot run because the move is outside it. The old hold should stop publishing as soon as the publisher can observe the document change.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/heldPointers.ts
- size: function
- cause: hold selection can use a tracker before its document is reconciled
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
