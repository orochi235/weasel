## Difference throws when two valid captures cover different-sized boxes
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: A host's base and comparison sources snap the same requested patch to backing pixels with different fractional origins. One returns a 40-pixel-wide crop and the other returns 41 at the same DPR. The difference view reports the size error instead of comparing the common lens patch.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independently rounded capture extents passed to a same-size primitive
- confidence: sure

## Difference compares different positions when capture origins differ
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: Two captures of an unchanged feature have the same dimensions but place the reticle one pixel apart within their bitmaps. Matching array indices marks the feature as changed. The compared image should be aligned by its own reticle before comparing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparison ignores the second capture's reticle offset
- confidence: sure

## Copied frame documents keep relative base URLs in the wrong document
- where: packages/labkit/src/loupe/lens/frameCopy.ts:59 (copyFrameDocument)
- scenario: A story at /stories/example/index.html declares a base href of ./assets/ and loads a relative stylesheet. The loupe imports the base into an about:blank frame whose fallback base comes from the outer lab. Relative requests now resolve under the lab's URL, so the copied story loses its styling. The copy should preserve the source document's resolved base URL.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: existing base element bypasses source base URI preservation
- confidence: sure

## Hit testing a mirrored iframe aims at the opposite side of the story
- where: packages/labkit/src/loupe/lens/intoFrames.ts:45 (intoFrames)
- scenario: An iframe is styled with scaleX(-1) and the pointer is near its visible left edge. The hit test looks near the inner document's left edge, though the browser displays its right edge there. Wheels and framed captures then target the wrong content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: axis-aligned bounds discard transform direction
- confidence: sure

## Follow overrides survive destruction of their lens API
- where: packages/labkit/src/loupe/lens/lensApi.ts:204 (watch)
- scenario: A host keeps its lens scene when it unmounts the overlay and drops the API, as the loupe guide permits. A Follow lens has received a pointer move. The live scene still owns the subscription and its hold, which keeps the old API and refs reachable and leaves the old reticle pose active when another API mounts. The subscription self-cleans only when the lens disappears or changes aim.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LabLoupe.tsx
- size: design
- cause: transient hold ownership has no disposal lifecycle
- confidence: sure

## Quick-lens release commits another writer's pose
- where: packages/labkit/src/loupe/lens/lensScene.ts:224 (keepHeldOps)
- scenario: Leave a quick Glass lens open, start a body drag with its own pose override, then press and release F2 while that preview is active. The key release reads the effective override even if the quick key never wrote a pose and stores the drag preview in history. Canceling the drag can no longer restore the original body position. A quick release should only commit its own carry.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts, packages/labkit/src/loupe/lens/lensActionDefs.ts
- size: design
- cause: override read loses writer identity
- confidence: sure

## A deleted quick lens preempts the latched lens until F2 is released
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:307 (lensLifeActions)
- scenario: Latch a toolbar lens, hold F2 to carry a separate quick lens, then undo its creation while F2 is down. Hover still routes every move to the deleted quick ID, which createLensApi.follow silently drops. The remaining latched lens should resume tracking as soon as the carried lens disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: carried ID is used without checking scene membership
- confidence: sure

## Split seam hit strip intercepts input outside the lens ellipse
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:97 (hitBoxesOf)
- scenario: Put the split seam near the left edge of an unselected circular lens. Near the top of the strip, its right side intersects the lens but its left side lies outside the circle. Pressing on that outside corner starts the seam drag instead of reaching the trial. The same happens more visibly on a stretched lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: function
- cause: rectangular hit box uses the largest height anywhere across the grab strip
- confidence: sure

## Updating the sampler sources closes the active toolbar lens
- where: packages/labkit/src/loupe/lens/useLabSwitch.ts:43 (useLabSwitch)
- scenario: A hook caller passes a replacement sources object while the toolbar lens is active and keeps the same lab switch and API. Effect cleanup removes the last mount and resets the switch to off. The new setup immediately calls latchGlass(false), recording a close for a lens the user left on. A sampler update should preserve the toggle and lens.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampler identity drives switch mount teardown
- confidence: sure

## Page-mode wheel over inline text never reaches the scroll container
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:86 (scrollByWheel)
- scenario: A page-mode vertical wheel over a lens lands on an inline span inside a scrollable story. The span's clientHeight is zero, so the initial conversion yields zero and the ancestor loop never starts. The wheel should be converted using the ancestor that can scroll.
- evidence: read
- severity: low
- fix:
- size: line
- cause: first hit's page size controls which axes are traversed
- confidence: sure

## Frame copies misalign the elements used to mirror scroll and form state
- where: packages/labkit/src/loupe/lens/frameCopy.ts:62 (copyFrameDocument)
- scenario: Open a same-origin story iframe whose head has no scripts or base element and whose body contains a scrolled list. The copy prepends a base element, shifting every copied body element by one in CloneCell's parallel element walks. The list's scroll offset is assigned to a different node. Removing script elements can shift the two lists independently as well.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: function
- cause: frame sanitization changes the element order used for positional state matching
- confidence: sure

## Reverse flex scrollers reject wheels that should move into their negative range
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:39 (canMove)
- scenario: Wheel up over a lens covering a chat log that uses column-reverse. At scrollTop zero the log can move up into its negative range, but the check declines and allows the wheel to reach an outer scroller. At the zero limit a downward wheel is consumed by the log even though it cannot move further in that direction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: vertical bounds assume offsets always run from zero to a positive maximum
- confidence: sure

## A lens can miss a body resize before the first observer delivery
- where: packages/labkit/src/loupe/lens/useLensRemeasure.ts:49 (useLensRemeasure)
- scenario: Mount a lens while a lab's layout is settling. It first renders with a left sidebar open, then the sidebar closes and changes the body's origin and size before the deferred observer delivers its first entry. That entry is ignored, so without another event the lens can retain the reticle client point measured before the layout change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first observer delivery is unconditionally dropped without comparing against the size used by the lens
- confidence: likely

## An existing scene selection does not focus its lens when the overlay mounts
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:37 (useFocusReports)
- scenario: Keep a scene with lens A selected, add a newer lens B, and mount a new overlay and API over that scene with an empty focus ref. The hook only reports future selection changes. The canvas already has A selected, but the close or zoom action targets B.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: selection subscription does not publish initial selection
- confidence: sure

## Zoom keys skip the rim's stops for an ordinary custom factor
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:152 (stepped)
- scenario: Initialize a lens at 3× through its settings. Zoom In goes to 6× and then 12×, and Zoom Out goes to 1.5×. The lens documentation says the keys stop at the same factors as the rim, which offers 1×, 2×, 4× and 8× in that range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiplicative stepping assumes its input is already a stop
- confidence: sure

## A stationary pointer no longer anchors Follow when the host camera moves
- where: packages/labkit/src/loupe/lens/lensApi.ts:265 (createLensApi)
- scenario: Move the pointer over a Follow lens attached to a host camera and keep the pointer still while wheeling to change that camera. The overlay redraws through the new view, moving the reticle away from the pointer. Even a later lens scene notification reuses the previously projected scene point. Follow should recompute from the last client point when its attachment changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: transient follow position is cached in scene space and ignores attachment changes
- confidence: sure

## Frame scheduler drops unrelated callbacks once one throws
- where: packages/labkit/src/loupe/lens/useFrameSchedule.ts:10 (useFrameSchedule)
- scenario: Two sources share a frame scheduler. A source callback throws while drawing, and a second callback is already queued to redraw another source. The queue was emptied before the loop, so the second callback never executes unless separately scheduled again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: a shared callback loop aborts after clearing its pending work
- confidence: sure

## Existing quick lens moves are written into history when the key gesture is canceled
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:340 (lensLifeActions)
- scenario: Hold F2 on an existing quick lens, move it, then have the dispatcher cancel ongoing gestures instead of committing the key release. The code still saves the transient pose as a move. Canceling the carry should drop the pose override and leave the existing lens at its committed position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancel reason gates tap-to-close but does not gate the pose commit
- confidence: likely

## Presses in a portal in another window cannot identify the pressed lens
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:8 (pressedLens)
- scenario: Render the overlay into a same-origin iframe container and select two lenses. Press the second lens without changing the selection. The target is an Element from the iframe's window, so the parent-window instanceof check rejects it and no focus report is made for the press.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hit-target type check is bound to the module's realm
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

<!-- done: 19 findings, files read: 24 -->
