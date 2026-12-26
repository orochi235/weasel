## A held browser shortcut can be claimed halfway through its press
- where: packages/core/src/input/keyState.ts:93 (createClaims.press)
- scenario: With Space configured in preventDefault, hold Ctrl and Space, then release Ctrl while Space keeps repeating. The first Space press is left to the browser, but the next repeat and eventual keyup are prevented. The documented ownership decision applies to the entire press.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts
- size: line
- cause: repeat events can acquire a claim
- confidence: sure

## A nested publisher in a shadow tree loses its drag coordinates to the outer publisher
- where: packages/core/src/input/usePublishPointer.ts:71 (speaker)
- scenario: Mount an outer publishing element first, then mount an inner publisher in its open shadow root under the same pointer provider. Press inside the inner publisher and drag. Both elements record a hold because the press is composed. The outer publisher wins every move because HTMLElement.contains does not cross the shadow boundary, so the store uses the outer camera instead of the inner camera.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: held-publisher ranking uses DOM ancestry instead of composed ancestry
- confidence: sure

## The first move after an unheard release can leave an in-bounds position published
- where: packages/core/src/input/usePublishPointer.ts:95 (hear), packages/core/src/input/usePublishPointer.ts:127 (ended)
- scenario: With a single publisher, press and move inside it, release where the document cannot hear the up, then reenter the document outside the publisher with no buttons down. The element's hold tracker clears the hold before the arbiter's document move handler, so that handler finds no speaker. The end listener discards the move and tests the previous in-bounds point instead. The store still reports the canvas until a later move enters a publisher.
- evidence: read
- severity: medium
- fix: packages/core/src/input/usePublishPointer.ts, packages/gestures/src/ui/pointerEnd.ts
- size: function
- cause: inferred release drops the current coordinates
- confidence: likely

## An ambient contribution named as the Escape default makes Escape throw
- where: packages/core/src/tools/useKeybindings.ts:115 (useKeybindings)
- scenario: Configure an active selection tool and the ambient middle-drag pan contribution, then pass its exported MIDDLE_DRAG_PAN_ID as defaultTool. With no higher Escape action enabled, the hook accepts the id because api.has includes ambient entries. The reset action calls setActive, which throws because the id is absent from the activatable registry. An unavailable default should let Escape fall through, as a removed default does.
- evidence: read
- severity: medium
- fix: packages/core/src/tools/useKeybindings.ts
- size: line
- cause: Escape tests membership in both tool slots
- confidence: sure

## The package entry documents a path-pose call that TypeScript rejects
- where: packages/core/src/index.ts:14 (package overview)
- scenario: An editor using Path poses follows the overview and calls snapBackOrDelete<Path> with radius and onFreeRelease while relying on AUTO_ORIGIN_PROJECTION. The public overload that omits origin requires x and y on TPose, so a path such as PolygonPath needs an explicit origin argument even though the implementation can project it automatically.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
- size: design
- cause: documented path default is excluded by the overload
- confidence: sure

## The scroll extent hook documents a different coordinate frame from the one it receives
- where: packages/core/src/layout/types.ts:179 (LayoutStrategy), packages/core/src/layout/types.ts:282 (LayoutStrategy.contentExtent)
- scenario: A custom strategy reuses the same container bounds and child-pose coordinates in childPoses and contentExtent to cache a measured arrangement by scene and container. For a translated, rotated container the layout pass supplies upright bounds centered at its world location, but containerScroll supplies bounds and children relative to the container frame and interprets the returned extent there. Following the public contract can yield a cache miss or a scroll range expanded by the world translation.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/defaults/containerScroll.ts
- size: function
- cause: scroll extent uses a different frame from other strategy hooks
- confidence: sure

## Removing a media-query listener from one list removes it from every list for that query
- where: packages/core/src/testing/matchMedia.ts:10 (makeMatchMedia)
- scenario: A test creates two list objects for the same resolution query and registers the same redraw callback on both, then disconnects one list. The double coalesces both registrations into one query-level Set entry and removes it, so firing the query never notifies the remaining list. Real matchMedia lists have independent event registrations.
- evidence: read
- severity: low
- fix: packages/core/src/testing/matchMedia.ts
- size: function
- cause: listener identity is scoped to query instead of list
- confidence: sure

## A media-query listener re-added during notification runs in the same dispatch
- where: packages/core/src/testing/matchMedia.ts:30 (makeMatchMedia.fire)
- scenario: Register two change listeners on one list. The first removes the second and then immediately adds that same function again. The double invokes the second in the current notification because its snapshot contains that function and its live Set contains the replacement. DOM dispatch skips the removed registration, and the replacement first runs on the next event.
- evidence: read
- severity: low
- fix: packages/core/src/testing/matchMedia.ts
- size: function
- cause: dispatch snapshots callbacks without distinguishing registration lifetimes
- confidence: sure

## Releasing over a slotted child clears the publisher that contains it on screen
- where: packages/core/src/input/usePublishPointer.ts:46 (over)
- scenario: Publish from a wrapper inside an open shadow root with a slot. Press, move, and release over a slotted light-DOM child drawn inside the wrapper. Moves reach the wrapper in the composed path, but when a root hit test returns the slotted child, wrapper.contains(child) is false. Ending the hold clears the position even though the pointer is still over the wrapper.
- evidence: read
- severity: low
- fix: packages/core/src/input/usePublishPointer.ts
- size: function
- cause: release hit testing uses DOM containment for a composed descendant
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

<!-- done: 9 findings, files read: 31 -->
