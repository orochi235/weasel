## Key polling survives blur of the iframe that owns the input
- where: packages/core/src/input/keyState.ts:180 (createKeyState)
- scenario: Pass the window of a same-origin iframe to attach and hold a movement key there, then move focus out of the frame and release the key outside. The state listens for blur on the caller's window and can retain the held key. The attached window should own the blur and visibility listeners.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts
- size: function
- cause: ambient window and document
- confidence: sure

## Captured drags can leave an outside pointer position published after release
- where: packages/core/src/input/usePublishPointer.ts:66 (usePublishPointer)
- scenario: Drag the SceneCanvas hand tool with pointer capture, move past the canvas, then release outside. Captured moves still target the canvas, so onMove deletes the outside marker and the document listener skips them. The held-pointer tracker drops the hold on pointerup before the browser sends the boundary leave following capture release. The stale outside point remains published between those events, including for consumers reading the store during release.
- evidence: read
- severity: low
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: capture retargeting hides physical exit
- confidence: likely

## Adopting a surface into a popout strands its outside-drag listener
- where: packages/core/src/input/usePublishPointer.ts:95 (usePublishPointer)
- scenario: Adopt the same publishing element into a same-origin popout, press there, and drag outside without pointer capture. heldPointers rehomes on the new press, but the publisher listens for outside moves on the old document. The shared store stops following the drag at the edge instead of reporting the new document's moves.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: document captured at setup
- confidence: sure

## Equal positions prevent a new surface from taking pointer ownership
- where: packages/core/src/input/usePublishPointer.ts:50 (usePublishPointer)
- scenario: Two publishers with identity cameras and no view registry share a provider. While a mouse is held over the first, touch the second at the same local world coordinate and move within it so it reports that coordinate too. The store suppresses the equal value and the second publisher never takes ownership. When the first clears its publication, the store becomes null despite the second pointer having published the latest position. The second surface should own that publication even though the exposed coordinates are identical.
- evidence: read
- severity: low
- fix: packages/core/src/input/usePublishPointer.ts, packages/routing/src/ambient/PointerContext.tsx
- size: design
- cause: value equality also suppresses ownership transfer
- confidence: sure

## Internal focus changes clear held keys in a popout
- where: packages/core/src/input/keyState.ts:172 (createKeyState)
- scenario: Attach to a host in a same-origin popout and hold a key while tabbing between two descendants. The new focus node belongs to the popout realm and fails the opener's instanceof Node check, so focusout clears the poll and untaken presses. Focus remains inside the attached host and the state should survive.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: cross-realm Node check
- confidence: sure

## The layout contract promises an upright frame to world-space hit hooks
- where: packages/core/src/layout/types.ts:167 (LayoutStrategy)
- scenario: A strategy author follows the interface-level promise that every hook sees a turned container upright and uses the same right-edge strip in dropRegion and getDropTargets. rankedContainers passes dropRegion the world AABB and tests against that box, while the target hook receives the upright container. On a quarter-turn the eligible strip and target arrangement face different directions. The contract should identify the frame used by the hit hooks.
- evidence: read
- severity: medium
- fix: packages/core/src/layout/types.ts
- size: line
- cause: blanket coordinate-frame promise
- confidence: sure

## Imperative activation disappears when tools have no shortcuts
- where: packages/core/src/tools/useKeybindings.ts:87 (useKeybindings)
- scenario: Mount with a nonempty tool registry whose tool definitions omit keybinding, then call the documented registry.trigger('tool.activate', { toolId }) from a toolbar. No binding is built, so the action is never registered and the toolbar cannot activate an otherwise eligible tool. Removing the last shortcut should remove the key binding while retaining the documented imperative action.
- evidence: read
- severity: medium
- fix: packages/core/src/tools/useKeybindings.ts
- size: line
- cause: action registration depends on shortcut count
- confidence: sure

## A refused test hook installation still modifies the window
- where: packages/core/src/test-hook/install.ts:28 (installTestHookIfRequested)
- scenario: In a development page with ?test=1, let a host own window.__weaselTest and mount a canvas. Installation returns null as promised, but liveList has already written an empty array to the window under the shared symbol. The documented refusal leaves the window untouched.
- evidence: read
- severity: low
- fix: packages/core/src/test-hook/install.ts
- size: line
- cause: allocation before ownership check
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
