## Difference throws when the two captures have different extents
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: A pixels source returns a 200×100 host box for the current story and a 180×100 box for its comparison after a layout change. Both captures are valid, but normalizing their DPR still leaves different widths, so the lens shows a size error instead of comparing the overlapping patch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DPR normalization without spatial alignment
- confidence: sure

## Difference highlights unchanged content when capture origins shift
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: Two equal-sized captures contain the same edge at the reticle, but one has more margin to the left of that reticle than the other. The edge lands at different bitmap indices and lights up as changed. The comparison should align the captures at their reticles before comparing pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison reticle offset ignored
- confidence: sure

## Relative base URLs in a copied frame resolve against the lab
- where: packages/labkit/src/loupe/lens/frameCopy.ts:59 (copyFrameDocument)
- scenario: A story at /stories/demo/index.html has a base href="../assets/" and a relative stylesheet. The lens keeps the relative base in its about:blank copy, where it resolves against the lab embedding URL, so the sheet can disappear or load from a different directory.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: relative base copied into a different document URL
- confidence: sure

## Copying a quirks-mode frame changes its layout mode
- where: packages/labkit/src/loupe/lens/frameCopy.ts:54 (copyFrameDocument)
- scenario: A same-origin story frame with no doctype uses quirks-mode box sizing. The lens imports only the root element into the existing about:blank document, so the copy keeps that document's layout mode and can show different box sizes from the story.
- evidence: read
- severity: low
- fix:
- size: design
- cause: document mode omitted by root-only copy
- confidence: likely

## Reflected frames resolve pointer hits on the opposite side
- where: packages/labkit/src/loupe/lens/intoFrames.ts:40 (intoFrames)
- scenario: A same-origin preview flipped with scaleX(-1) is hit 20 px from its visible left edge. The code maps that to 20 px from the inner left edge even though the browser displays the inner right side there, so the wrong element is sampled or receives a forwarded wheel.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsigned bounding-box mapping
- confidence: sure

## A quick lens can commit another writer's preview into history
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:340 (lensLifeActions)
- scenario: Hold F2, begin dragging its existing Glass body, then release F2 while the body drag preview is active. The release commits the scene's composed override, which can be the drag preview. Canceling the body drag afterward leaves its preview pose committed by the quick key.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts, packages/labkit/src/loupe/lens/lensScene.ts
- size: design
- cause: committing the composed pose instead of the action's own hold
- confidence: sure

## A deleted focused lens blocks actions in the lens fixture
- where: packages/labkit/src/loupe/lens/lensApi.fixture.ts:27 (lensApiFixture)
- scenario: Add two lenses, explicitly focus the first, and close it. The fixture keeps returning the deleted id, so subsequent lens actions decline even though the second lens is still up. The production API falls back to the surviving lens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale focus id accepted
- confidence: sure

## Keyboard zoom skips the slider's stops for a custom starting factor
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:187 (settingActions)
- scenario: Park a lens at factor 3 using its settings. Zoom in goes to 6 and zoom out goes to 1.5, although the rim slider's neighboring stops are 4 and 2 and the loupe guide says the track and keys use the same stops.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiplying instead of stepping through the stop list
- confidence: sure

## A matching override from another writer can prevent a follow hold from being published
- where: packages/labkit/src/loupe/lens/lensApi.ts:217 (createLensApi)
- scenario: Another writer already holds the reticle at the pointer when follow starts. The composed pose matches, so follow creates an empty hold. Dropping the other writer then makes the reticle jump back to its stored pose even though follow was never released.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hold deduplication uses composed override
- confidence: sure

## A stationary Follow or latched lens drifts off the pointer when its camera changes
- where: packages/labkit/src/loupe/lens/lensApi.ts:266 (createLensApi)
- scenario: After following the pointer under an attached camera, pan the camera with a wheel action without moving the pointer. The saved aim is in the old scene coordinates, so the body or reticle pans with the scene and stays off the pointer until a new hover arrives.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: follow stores scene point without watching its projection
- confidence: sure

## Dropping the lens API leaves active holds and scene listeners behind
- where: packages/labkit/src/loupe/lens/lensApi.ts:205 (createLensApi)
- scenario: Let a host-owned scene survive the unmount or replacement of its lens API while a lens is following. The scene still retains the old API's watcher and the lens retains its override until its aim changes or it is removed. A latch also keeps a watcher while its lens survives. Remounting the host can accumulate stale ownership on the same scene.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LabLoupe.tsx, packages/forge/src/shell/loupe/ForgeLoupe.tsx
- size: design
- cause: no lifecycle release for API-owned state
- confidence: sure

## The split seam takes presses outside a round lens
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:43 (seamBox)
- scenario: With a 160 px circular lens and seam at 5%, the strip's height is computed at its edge nearest the circle center. Near the upper outer corner of the strip, the point lies outside the circle but still hits the seam and steals the underlying trial's press.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: function
- cause: rectangular bounds used as the clipped hit shape
- confidence: sure

## Narrow square lenses collapse every zoom stop to the same point
- where: packages/labkit/src/loupe/lens/lensZoomTrack.ts:38 (LINE.shape)
- scenario: Resize a square lens to a 30 px wide interior. Both track endpoints are at x=16, so the seven stops occupy the same point and dragging cannot select positions along the rim.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed insets consume the entire track
- confidence: sure

## Diagonally overlapping stretched lenses can draw a leader
- where: packages/labkit/src/loupe/lens/lensScene.ts:72 (leaderPath)
- scenario: After independent scene pose edits, a square lens has a 160×40 body and a 20×80 reticle with centers separated by (70,50). Their boxes overlap while the centerline leaves the body at (28,20) and enters the reticle at (60,42.86). The leader is drawn through that gap even though it is meant to disappear on overlap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: centerline intersection used as a general overlap test
- confidence: sure

## A Follow reticle shows the old patch size throughout a body resize preview
- where: packages/labkit/src/loupe/lens/reticleFollower.ts:27 (resized)
- scenario: Follow a pointer away from the reticle's stored position, then resize the body. The transform follower centers its preview on the stored reticle position. The live hold still uses the old dimensions because preview updates go through the override store, so the visible reticle either moves to the old center during the preview or stays at the old size until commit.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: function
- cause: preview uses stored pose and bypasses hold refresh
- confidence: sure

## Alpha-only antialiasing is invisible to the pixel grid
- where: packages/labkit/src/loupe/lens/pixelGrid.ts:60 (softEdgeMask)
- scenario: An antialiased black edge on transparency has adjacent black pixels with alpha 0, 128 and 255. The middle pixel blends its neighbors and should be tinted, but all three RGB channels are flat and the mask stays zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blend detection ignores alpha
- confidence: sure

## Page-mode wheel input over inline content loses the scroll axis
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:84 (scrollByWheel)
- scenario: A DOM_DELTA_PAGE vertical wheel lands on a span in a scrollable panel. The inline span has clientHeight zero, so the first conversion clears wantY and the loop never reaches the ancestor with a usable page height.
- evidence: read
- severity: low
- fix:
- size: line
- cause: initial wheel intent derived from hit element size
- confidence: sure

## Overscroll containment is ignored when a nested container has no scroll range
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:60 (holdsChain)
- scenario: A nested overflow:auto panel with overscroll-behavior:contain has only a few rows after filtering, and fits its contents. A wheel forwarded over the panel scrolls the outer page because zero room skips the containment check. The panel is already at its boundary and containment should stop the chain there.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scroll range treated as a prerequisite for containment
- confidence: sure

## A source refresh turns off the lab switch and deletes the latched lens
- where: packages/labkit/src/loupe/lens/useLabSwitch.ts:36 (useLabSwitch)
- scenario: A host keeps the same switch and API while replacing its source map to change sampling. The effect cleanup releases the only mount, which resets the switch to off, and the new effect closes the existing latch during setup. An update that should only replace the sampler records a lens deletion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: switch mount lifetime tied to source identity
- confidence: sure

## Moving inside a story iframe leaves the lab's opening point stale
- where: packages/labkit/src/loupe/lens/useLabBody.ts:36 (useLabBody)
- scenario: Move from the lab into a same-origin story iframe, then move within the story before opening a lens through the host API. Pointer moves in that document never reach the lab body's listener. The lens opens at the last outer point or the lab center instead of at the last pointer position over the story.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pointer tracking does not cross document boundaries
- confidence: sure

## A preselected lens is ignored when focus reporting mounts
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:36 (useFocusReports)
- scenario: A host selects the first of two lenses in a persistent scene before mounting its overlay. The hook snapshots that selection without reporting it. An action using the host's focus ref targets the last-added lens until the user changes selection or presses a hit box.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: initial selection never reported
- confidence: sure

## Scrolling within an open shadow root misses lens remeasurement
- where: packages/labkit/src/loupe/lens/useLensRemeasure.ts:39 (useLensRemeasure)
- scenario: Scroll an overflow container in an open shadow root under a stationary lens so that a different lens region moves beneath its reticle. The non-composed scroll event stays inside the shadow root, so the window capture listener does not reroute the lens to the new region.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: scroll observation limited to the outer window
- confidence: sure

## A resize before the first observer delivery is discarded
- where: packages/labkit/src/loupe/lens/useLensRemeasure.ts:49 (useLensRemeasure)
- scenario: The loupe renders, then a sidebar changes the body's size before the deferred ResizeObserver first delivers. That first delivery carries the new size, but is discarded unconditionally. If nothing moves afterward, the sources never receive a resize remeasurement.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first size notification assumed to describe initial layout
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

<!-- done: 23 findings, files read: 24 -->
