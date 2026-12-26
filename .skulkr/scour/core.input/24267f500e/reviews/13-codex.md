## A browser-owned chord can become an owned key halfway through autorepeat
- where: packages/core/src/input/keyState.ts:93 (createClaims)
- scenario: Hold Ctrl+ArrowDown with ArrowDown configured for prevention, then release Ctrl while continuing to hold ArrowDown. The initial press goes to the browser, but the next repeat claims it and its eventual keyup is prevented. The initial press should decide ownership through release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: recomputing ownership on repeat
- confidence: sure

## An adopted key target retains held keys until the next keyboard event
- where: packages/core/src/input/keyState.ts:220 (createKeyState.attach)
- scenario: Attach to a focused iframe element, hold a movement key, then adopt the element into a popout without delivering a keyup or focusout in the old document. A polling loop still sees the key down, and the new window's blur cannot clear it because the lifecycle listeners follow only on a key event. Adoption is documented to release the poll.
- evidence: read
- severity: low
- fix:
- size: design
- cause: document changes are only checked on key events
- confidence: likely

## Pointer releases inside slotted publishers clear their position
- where: packages/core/src/input/usePublishPointer.ts:46 (over)
- scenario: Mount a publisher on a shadow-tree wrapper containing a slot, then drag and release over a slotted light-DOM child. A shadow-root hit test can return the slotted child, but the wrapper's DOM contains check rejects it, clearing the pointer even though the child is drawn inside the wrapper.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM ancestry used for a composed-tree hit
- confidence: likely

## The outer surface wins held-pointer arbitration across a shadow boundary
- where: packages/core/src/input/usePublishPointer.ts:71 (createArbiter.speaker)
- scenario: Publish from a shadow host and an inner canvas in its shadow root into one pointer store. Both trackers hear the composed press. If the outer publisher was registered first, the host's contains check rejects its shadow descendant, so the host camera publishes throughout the inner canvas drag. The innermost holder should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM ancestry used to rank composed-tree surfaces
- confidence: sure

## A release inside a held surface can leave the pointer at its old coordinates
- where: packages/core/src/input/usePublishPointer.ts:131 (createArbiter.ended)
- scenario: Drag outside a publishing surface and then release back inside before another pointermove is delivered, as can happen with sampled touch input. The release hit test keeps the last position, which was outside. Consumers such as paste-at-pointer read the stale world point until another move.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release coordinates used only for containment
- confidence: likely

## A pointer mapping that stops answering leaves the last world point live
- where: packages/core/src/input/usePublishPointer.ts:83 (createArbiter.publish)
- scenario: Give SceneCanvas a clientToWorld override that maps its drawing area and returns null over an unmappable area within the same element. Move from the drawing area into that area. There is no pointerleave, and the null result leaves the previous world point in the store, so a paste-at-pointer consumer still uses the last mapped location.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: null mapping skips invalidation
- confidence: sure

## Scroll extent hooks receive a different coordinate origin from arrangement hooks
- where: packages/core/src/layout/types.ts:282 (LayoutStrategy.contentExtent)
- scenario: A custom layout with both childPoses and contentExtent shares a calculation for a fixed world-space extent, as permitted by the documented world-aligned upright frame. Move its container away from the origin. The arrangement pass sees the translated box, while scrollRange gives contentExtent the box and children decomposed against the container itself. An absolute end coordinate is then compared against a local bound and produces the wrong scroll limit.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/containerScroll.ts
- size: function
- cause: scroll range bypasses the layout strategy coordinate conversion
- confidence: sure

## Swapping the test probe map keeps reads and registrations on the old map
- where: packages/core/src/test-hook/useTestHook.ts:18 (useTestHook)
- scenario: Mount useTestHook with a TestHookRefs probe map, then render the same enabled hook with a replacement map holding fresh getters. The window hook continues reading and registering against the old map, while its scene and view getters use the new refs. The probe map is optional and the hook promises values from the last committed render.
- evidence: read
- severity: low
- fix: packages/core/src/test-hook/createTestHook.ts
- size: function
- cause: probe map captured at installation
- confidence: sure

## Re-adding another media query listener lets it run in the current dispatch
- where: packages/core/src/testing/matchMedia.ts:30 (makeMatchMedia.fire)
- scenario: A change listener removes and re-adds a second listener before the second listener's turn. The helper's snapshot contains the same callback object and the live set contains it again, so it runs this time. DOM dispatch skips the removed registration and only calls the new one on a later event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snapshot tracks callbacks instead of registrations
- confidence: sure

## Escape can throw when its default names an ambient entry
- where: packages/core/src/tools/useKeybindings.ts:114 (useKeybindings)
- scenario: Build a ToolsApi with a registered active tool and createMiddleDragPanContribution in ambient, then supply MIDDLE_DRAG_PAN_ID as defaultTool. Press Escape after any higher priority Escape actions have declined. api.has accepts ambient entries, but the reset action calls setActive, which throws for ids outside the registry. An unavailable default should leave the reset action disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: membership check includes entries that cannot activate
- confidence: sure

## An adopted publisher can speak with its previous document's hold
- where: packages/core/src/input/usePublishPointer.ts:98 (createArbiter.hear)
- scenario: Publish from two same-origin documents into one store. Press on a surface in the first, then adopt it into the second while the mouse button stays down. On the first move over the other surface in the second document, document capture runs before the adopted element can update its tracker, and the old hold makes the adopted surface speak. If further moves stay over the other surface, the adopted element never gets a move to discard the old hold.
- evidence: read
- severity: low
- fix:
- size: function
- cause: arbitration reads held state before checking the publisher's document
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

<!-- done: 11 findings, files read: 31 -->
