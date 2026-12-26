## Repeats can claim a shortcut that its original press left to the browser
- where: packages/core/src/input/keyState.ts:93 (createClaims)
- scenario: Attach with KeyD owned, press Ctrl+D, then lift Ctrl while D is still repeating. The first plain repeat adds KeyD to claimed and prevents both that repeat and the eventual D keyup, although the original chord and its release were supposed to belong to the browser.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: repeats can create claims
- confidence: sure

## An owned release stopped by a child keeps its browser default
- where: packages/core/src/input/keyState.ts:267 (createKeyState)
- scenario: Attach to a host with Space owned. A focused descendant lets keydown bubble but stops propagation on keyup. The owned press is prevented and capture clears the poll on release, but the release remains unprevented and its claim remains recorded. The documented release guarantee applies wherever that owned release lands.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: function
- cause: owned keyup handling depends on bubbling
- confidence: sure

## Pointer holds in a shadow tree can be assigned to the outer surface
- where: packages/core/src/input/usePublishPointer.ts:71 (createArbiter)
- scenario: Register an outer publisher first and a publisher in its descendant's open shadow root second with the same store. Press inside the inner publisher. Both held trackers see the press, but outer.el.contains(inner.el) is false across the shadow boundary, so the next drag move uses the outer camera instead of the inner one.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: hold arbitration uses light-DOM containment
- confidence: sure

## The first move after a missed release can publish through the old drag surface
- where: packages/core/src/input/usePublishPointer.ts:102 (createArbiter)
- scenario: Mount sibling publishing surfaces A then B. Press on B, miss the release outside the document, and reenter over A with no buttons. A installed the shared document move listener before B installed its held tracker, so the arbiter publishes through B while B still looks held. The end listener can then clear the store, and the event is already marked heard when A receives it. A should publish the first unheld move.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: move arbitration precedes release reconciliation
- confidence: sure

## A media query listener can run after removal and re-registration in the same dispatch
- where: packages/core/src/testing/matchMedia.ts:30 (makeMatchMedia)
- scenario: Register listeners A and B on a query. In A, remove B and re-add that same callback. The current fire still runs B because the snapshot and live membership both use callback identity. The removed registration should be skipped and the new registration should wait for the next fire.
- evidence: read
- severity: low
- fix: packages/core/src/testing/matchMedia.ts
- size: function
- cause: dispatch snapshots callbacks rather than registrations
- confidence: sure

## Escape can try to activate an ambient contribution and throw
- where: packages/core/src/tools/useKeybindings.ts:114 (useKeybindings)
- scenario: Create a ToolsApi with an active selection tool and an ambient contribution such as viewport.dragPanBinding. Pass that ambient id as defaultTool and press Escape with nothing else to cancel. ToolsApi.has accepts ambient ids, so the reset action invokes setActive, which throws because the id is outside the activatable registry. Escape should decline an unavailable target, as it already does for a missing id.
- evidence: read
- severity: medium
- fix: packages/core/src/tools/useKeybindings.ts
- size: line
- cause: default target checked against ambient and active entries together
- confidence: sure

## Releasing a publisher can leave listeners on its old document
- where: packages/core/src/input/usePublishPointer.ts:174 (createArbiter)
- scenario: Share a store between a main canvas and a canvas in a popout. Start a press in the popout, then tear down its canvas and close the popout before the old document delivers an end event. The popout's publisher is removed, but the press record still holds its event and the onPointerEnd cleanup for its document. The main canvas keeps the arbiter alive, so the dead document is retained until a press reuses that id or the last publisher unmounts. The removed publisher's press should stop being watched once no remaining publisher owns it.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: press listeners cleaned up only on last publisher teardown
- confidence: sure

## A detached keyboard attachment can still reset another attachment's keys
- where: packages/core/src/input/keyState.ts:284 (createKeyState)
- scenario: Attach a poll to two targets and detach the first. Press a movement key on the second, then call the first disposer's cleanup again. Although the first attachment is already gone, its disposer calls release and marks the second target's still-held key up. Repeating the first cleanup should leave the other attachment's new input alone.
- evidence: read
- severity: low
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: detach calls release after its claims have already been deleted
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
