## Frame copies resolve relative base URLs against the host page
- where: packages/labkit/src/loupe/lens/frameCopy.ts:59 (copyFrameDocument)
- scenario: A same-origin frame at /examples/button/index.html declares <base href="./assets/"> and loads theme.css. The copied base resolves against the new about:blank frame's inherited host URL, so the lens requests the stylesheet from the host's assets directory instead of /examples/button/assets/.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: relative base copied into a document with a different fallback URL
- confidence: sure

## Difference painting throws when capture dimensions differ
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: A pixel source returns a full patch for the baseline and a clipped patch for the comparison, such as when a changed viewport puts the patch partly outside the capture area. Each bitmap is resampled to its own box dimensions. diffPixels then throws for the two sizes, so the lens reports a size error instead of painting a difference over aligned pixels or returning an unavailable result.
- evidence: read
- severity: low
- fix:
- size: function
- cause: comparison buffers are sized independently with no geometry check
- confidence: likely

## A round lens's split seam takes presses outside the visible lens
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:96 (hitBoxesOf)
- scenario: In an unselected round split lens, move the seam toward the right edge. The hit strip takes its full rectangular height from the left edge of the strip, where the ellipse is taller. A press in its upper-right corner can start a seam drag even though that point lies outside the lens and should reach the trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx, packages/labkit/src/loupe/lens/Lens.less
- size: design
- cause: seam's bounding rectangle used as its hit region
- confidence: sure

## Page-mode wheels can fail to scroll from inline content
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:86 (scrollByWheel)
- scenario: A vertical DOM_DELTA_PAGE wheel lands on a plain inline span inside an overflow:auto pane under a lens. The span's clientHeight is zero, so conversion to pixels makes wantY false before the pane is visited. The pane stays put and the original wheel can scroll the overlay's ancestors.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wheel axis intent computed from the hit element's page size
- confidence: sure

## A wheel can escape a pane that sets overscroll-behavior
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:60 (holdsChain)
- scenario: An overflow:auto pane sets overscroll-behavior-y:contain and currently has too little content to overflow, such as an empty sidebar. A wheel forwarded beneath the lens skips the pane because its scroll range is zero and scrolls the enclosing page, even though the pane is already at its boundary and contains the scroll chain.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment requires a positive scroll range
- confidence: likely

## A frame copy can mirror live state onto the wrong elements
- where: packages/labkit/src/loupe/lens/frameCopy.ts:57 (copyFrameDocument)
- scenario: A story frame has a script in its head followed by a body with live form controls or a scrolled pane. Removing scripts and inserting a base changes the copy's element indices. The caller's mirrorState pairs original and copied elements by those indices, so with two scripts and one inserted base, a typed value or scroll offset can go to the wrong element or be lost.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: function
- cause: structural edits invalidate positional state pairing
- confidence: sure

## Difference compares pixels at different positions relative to the reticle
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: Two equal-size captures show identical content around the same reticle, but the comparison source's crop starts one pixel farther left. The two captures report different at.x values. The diff compares raw row and column indices, lighting stationary edges as changed instead of aligning the captures on their reticles.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison crop origin ignored
- confidence: sure

## Lens zoom shortcuts can miss every intermediate rim stop
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:152 (stepped)
- scenario: A lab parks a lens at 3× through its numeric factor setting. Zoom In goes to 6×, then 12×, while the rim offers 4×, 8× and 16×. Zoom Out from 3× goes to 1.5× instead of the next lower stop, 2×.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: multiplicative stepping on an arbitrary starting factor
- confidence: sure

## Dropping a lens API leaves follow overrides installed on a retained scene
- where: packages/labkit/src/loupe/lens/lensApi.ts:205 (createLensApi)
- scenario: A host moves a Follow lens, unmounts its overlay and keeps its scene for a later overlay. The scene still holds the old API's listener and pose hold. A replacement API can follow the same lens and call unfollow, yet the old hold still shows through and ordinary scene changes continue to run the old API's watcher until the aim changes or the lens is deleted.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LabLoupe.tsx
- size: design
- cause: active holds and latch watches have no API teardown
- confidence: sure

## Matching another writer's pose can leave a followed lens with no hold
- where: packages/labkit/src/loupe/lens/lensApi.ts:218 (createLensApi)
- scenario: A temporary override already places a reticle at the point supplied to follow. The API allocates its own hold but skips publishing into it because the combined scene override already matches. When the temporary writer drops its hold, the reticle jumps to its stored pose until the pointer moves again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equality check reads the combined pose instead of this writer's pose
- confidence: sure

## Compare can appear enabled while the host has no menu handler
- where: packages/labkit/src/loupe/lens/lensApi.ts:281 (createLensApi)
- scenario: A host supplies a compare ref initialized to null while a menu is unmounted. The API advertises a callable openCompareMenu and the action enables Compare with… on a current lens, but invoking it silently does nothing until the ref is filled.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/lensActionDefs.ts
- size: function
- cause: presence of the ref is treated as presence of its current handler
- confidence: sure

## Resize preview moves a Follow reticle back to its stored location
- where: packages/labkit/src/loupe/lens/reticleFollower.ts:27 (resized)
- scenario: Move a Follow reticle away from its saved center and resize the body alone. The follower publishes a new reticle pose centered on the saved position, covering the Follow hold during the resize. The patch jumps during the drag and jumps back when the preview releases instead of resizing around the active aim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resize preview reads stored reticle pose while another writer holds the effective pose
- confidence: sure

## Shrinking a round lens collapses its rim zoom to one point
- where: packages/labkit/src/loupe/lens/lensZoomTrack.ts:47 (zoomTrackOf)
- scenario: Resize a circular lens to 40×40. The 24 px inset makes the Along arc radius zero, so every zoom stop is at the same point and a pointer drag cannot traverse them. The square track likewise places its centerline outside a body shorter than its fixed inset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed zoom insets exceed the available space after resize
- confidence: sure

## A stopped pointermove leaves new lenses aimed at an earlier location
- where: packages/labkit/src/loupe/lens/useLabBody.ts:36 (useLabBody)
- scenario: A trial drag control stops propagation of pointermove. Move within that control, then open a new lens or latch Glass. The bubbled listener never records the move, so the initial reticle goes to the last unrelated point, or the lab center, rather than where the pointer is.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer tracking only runs in the bubble phase
- confidence: sure

## Frame hit testing uses the wrong coordinates in rotated or reflected frames
- where: packages/labkit/src/loupe/lens/intoFrames.ts:40 (intoFrames)
- scenario: Put a same-origin iframe under transform:scaleX(-1), then forward a wheel over the pane visibly on its left. The ratio of bounding width to offsetWidth stays positive, so the inner hit test selects the pane on the opposite side. The same coordinate conversion is used to center a Live frame copy.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/frameCopy.ts, packages/labkit/src/loupe/lens/cloneSource.ts
- size: design
- cause: bounding-box scale ratios discard the transform's sign and orientation
- confidence: sure

## One failing frame callback discards all callbacks queued behind it
- where: packages/labkit/src/loupe/lens/useFrameSchedule.ts:10 (useFrameSchedule)
- scenario: Two sources schedule work for the same frame and the first source throws while drawing. The scheduler already emptied the queue, so the second source's valid update never runs and remains stale until independently invalidated again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a shared drain aborts on the first callback exception
- confidence: sure

## The lab's loupe toggle turns itself off when the source map changes
- where: packages/labkit/src/loupe/lens/useLabSwitch.ts:43 (useLabSwitch)
- scenario: With the last mounted loupe switched on, render the hook again with a replacement source map while preserving the lab and API. Effect cleanup unregisters the only mount, resetting the switch to off. The new effect then closes the lens and writes an undo entry even though the user only changed sources.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sampler dependency tears down switch registration
- confidence: sure

## A resize before the first observer delivery is missed
- where: packages/labkit/src/loupe/lens/useLensRemeasure.ts:49 (useLensRemeasure)
- scenario: Mount a loupe over a body that changes size when a sibling panel finishes mounting before the first ResizeObserver delivery. The initial remeasure saw the old geometry, but the first observer delivery carries only the new size and is discarded. Without a later observed change, reticle geometry and source routing can remain stale.
- evidence: read
- severity: low
- fix:
- size: function
- cause: initial observer delivery assumed to match the last measured layout
- confidence: likely

## Same-document focus detection fails in an iframe portal
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:8 (pressedLens)
- scenario: A parent-window React tree renders its lens overlay into a same-origin iframe. With a lens selected, focus another lens through its chrome and then press the already-selected lens. The iframe hit element fails the parent realm's instanceof Element check, and the unchanged selection produces no report. Keyboard lens actions still target the chrome-focused lens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: event-target check uses the module realm's Element constructor
- confidence: sure

## The action fixture keeps a closed lens focused
- where: packages/labkit/src/loupe/lens/lensApi.fixture.ts:27 (lensApiFixture)
- scenario: Add two lenses, focus the first explicitly, then close it through the actions. The fixture's current() keeps returning its deleted ID, so subsequent actions decline. The real API falls back to the second lens in the same sequence.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixture does not validate the focused lens against the scene
- confidence: sure

## Files read

packages/labkit/src/loupe/lens/difference.ts
packages/labkit/src/loupe/lens/frameCopy.ts
packages/labkit/src/loupe/lens/intoFrames.ts
packages/labkit/src/loupe/lens/lensActionDefs.ts
packages/labkit/src/loupe/lens/lensActionFactory.ts
packages/labkit/src/loupe/lens/lensApi.fixture.ts
packages/labkit/src/loupe/lens/lensApi.ts
packages/labkit/src/loupe/lens/lensHitBoxes.ts
packages/labkit/src/loupe/lens/lensScene.ts
packages/labkit/src/loupe/lens/lensShapes.ts
packages/labkit/src/loupe/lens/lensTypes.ts
packages/labkit/src/loupe/lens/lensZoomTrack.ts
packages/labkit/src/loupe/lens/pixelGrid.ts
packages/labkit/src/loupe/lens/reticleFollower.ts
packages/labkit/src/loupe/lens/scrollByWheel.ts
packages/labkit/src/loupe/lens/useCaptureDelay.ts
packages/labkit/src/loupe/lens/useFocusReports.ts
packages/labkit/src/loupe/lens/useFrameSchedule.ts
packages/labkit/src/loupe/lens/useLabBody.ts
packages/labkit/src/loupe/lens/useLabSwitch.ts
packages/labkit/src/loupe/lens/useLensCanvasTarget.ts
packages/labkit/src/loupe/lens/useLensRemeasure.ts
packages/labkit/src/loupe/lens/useLensShapes.ts
packages/labkit/src/loupe/lens/useWheelPassThrough.ts

<!-- done: 20 findings, files read: 24 -->
