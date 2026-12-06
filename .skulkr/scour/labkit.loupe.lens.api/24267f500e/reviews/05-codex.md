## Quick lens movement is committed when the held gesture is canceled
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:330 (lensLifeActions)
- scenario: Open the quick lens, hold F2 and move it, then cancel the ongoing gesture. The end handler records the preview position in history even though the ending reason was cancellation. Canceling the move should release the hold and restore the stored pose.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: commit reason only gates tap detection
- confidence: sure

## Relative base URLs in copied frame documents resolve against the outer page
- where: packages/labkit/src/loupe/lens/frameCopy.ts:58 (copyFrameDocument)
- scenario: A same-origin story at /stories/card/index.html declares a base href of ./assets/ and links theme.css. The lens retains the relative base in its about:blank iframe, which derives its fallback URL from the outer page. The copied stylesheet can load from the wrong directory. It should resolve to /stories/card/assets/theme.css.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: copied relative base uses a different fallback URL
- confidence: sure

## Frame copy edits shift the state-mirroring indices
- where: packages/labkit/src/loupe/lens/frameCopy.ts:57 (copyFrameDocument)
- scenario: An isolated story without an explicit base element has a scrolled container. Adding a base to the copy shifts the positional indices used by mirrorState. Removing scripts can shift them again. If the container's index differs, its scroll offset is written to a different element or skipped, so the lens magnifies a different part of the story.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: function
- cause: frame sanitization changes element order used for positional matching
- confidence: sure

## Live lens copies can load a second iframe or embed when it is the copy root
- where: packages/labkit/src/loupe/lens/frameCopy.ts:28 (stillLoads)
- scenario: Configure the clone source's root selector to match an iframe, then put the reticle over that root where usable frame contents cannot be read, such as a cross-origin iframe. The fallback clones and attaches the iframe itself. stillLoads strips URLs only from descendants, so the clone loads the iframe URL again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: sanitization skips the root element
- confidence: sure

## Rotated and mirrored story frames receive incorrect wheel coordinates
- where: packages/labkit/src/loupe/lens/intoFrames.ts:41 (intoFrames)
- scenario: Apply scaleX(-1) to an isolated story iframe containing two side-by-side scroll panes and wheel over one through the lens. The bounding box has positive width and the conversion measures from its left edge, so hit testing picks the opposite pane. The inner point should come from the inverse frame transform.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unsigned axis-aligned frame coordinate conversion
- confidence: sure

## Difference compares capture indices without aligning their reticles
- where: packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)
- scenario: Compare a normal capture and a 2× capture of the same edge with the reticle at a fractional client coordinate. Outward pixel snapping can make their crop origins differ by half a host pixel, or make their CSS extents differ. The code rescales each full bitmap independently and ignores compared.at, so it can light a shifted edge where the images agree or throw a size mismatch. Both captures should be sampled on the same reticle-relative region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: resampling uses independent crop extents and no common origin
- confidence: sure

## A split seam takes pointer input outside a round lens
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:97 (hitBoxesOf)
- scenario: Drag the split seam near an elliptical lens's left rim, then press within four pixels of the seam on the outer side of the ellipse. The seam's rectangular box uses the height at the strip's innermost edge and accepts the press outside the visible lens. That point should reach the trial underneath an unselected lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/compare.ts, packages/labkit/src/loupe/lens/LensOverlay.tsx
- size: function
- cause: rectangular seam strip lacks per-point ellipse clipping
- confidence: sure

## Page-mode wheels can be dropped when the hit element has no client box
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:86 (scrollByWheel)
- scenario: A page-mode wheel hits an SVG path in a scrollable panel beneath the lens. The path has zero client height and width, so converting the deltas at the path clears both axis flags and the ancestor walk never reaches the panel. The deltas should be scaled against the eventual scrolling element.
- evidence: read
- severity: low
- fix:
- size: line
- cause: axis intent inferred from the hit element's scaled deltas
- confidence: sure

## Dropping a host lens API can leave its pose holds attached to the scene
- where: packages/labkit/src/loupe/lens/lensApi.ts:204 (createLensApi)
- scenario: A host keeps its lens scene, unmounts its overlay and drops the API while a Follow lens has a held pose, then mounts a new API against the same scene. The old API's scene subscription and pose override survive. Its callback can reapply the old reticle location on later scene edits, and the new API cannot release the old hold by calling unfollow. Teardown should release the old API's overrides and listeners while leaving stored scene edits intact.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LabLoupe.tsx
- size: design
- cause: scene-owned subscription and overrides have no API teardown
- confidence: sure

## Pinning a lens can persist another writer's preview pose
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:197 (pinOps)
- scenario: Switch a lens to Follow and, before this API moves it, let an independent scene writer put a preview pose on its reticle. Invoke Pin. keepHeldOps reads the folded scene override and stores that other writer's pose in history. Dropping the unrelated preview still leaves the lens at that temporary position. Pinning should persist the pose owned by the lens's follow hold if it has one.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/lensApi.ts, packages/labkit/src/loupe/lens/lensScene.ts
- size: design
- cause: hold ownership discarded when committing the folded pose
- confidence: sure

## A connected compare action can silently do nothing
- where: packages/labkit/src/loupe/lens/lensApi.ts:281 (createLensApi)
- scenario: A host supplies a compare ref whose current value is null while its compare menu is unavailable. With a lens open, the Compare with action sees the wrapper function and stays enabled, but invoking it calls no handler. It should be disabled until the ref has a menu handler.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/lens/lensActionDefs.ts
- size: line
- cause: availability checks the stable wrapper instead of the live callback
- confidence: sure

## Zoom keys can produce factors between the rim slider's strict stops
- where: packages/labkit/src/loupe/lens/lensActionDefs.ts:152 (stepped)
- scenario: A host parks a lens at factor 3 through its settings. Zoom In sets it to 6 while the rim slider uses strict power-of-two stops. The keys should move through the same set of stops as the rim, including from a factor supplied by the host.
- evidence: read
- severity: low
- fix:
- size: function
- cause: multiplicative zoom does not choose from the declared stops
- confidence: sure

## A story iframe inside an open shadow root is missed by the Live lens
- where: packages/labkit/src/loupe/lens/frameCopy.ts:19 (framedRootAt)
- scenario: Put a same-origin story iframe inside an open shadow root on a trial. The outer document hit test returns the shadow host. framedRootAt returns before intoFrames can descend through that host, so the Live lens cannot select the framed document even though wheel routing can reach it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: top-level iframe check precedes composed hit traversal
- confidence: sure

## Pressing an already-selected lens in another window fails to restore its action focus
- where: packages/labkit/src/loupe/lens/useFocusReports.ts:8 (pressedLens)
- scenario: A host portals its lens overlay into a same-origin secondary document, has one lens selected, and uses another lens's chrome to give it action focus. Press the selected lens without changing the selection. Its hit-box element belongs to the secondary window's Element class, so both press handlers miss it and the next lens action still targets the other lens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hit target tested against the wrong DOM realm
- confidence: sure

## Scrolling inside a shadow root can leave stationary lenses pointed at stale content
- where: packages/labkit/src/loupe/lens/useLensRemeasure.ts:39 (useLensRemeasure)
- scenario: A host mounts a lab inside a scrolling pane in an open shadow root. Scrolling that pane changes the lab body's client origin without resizing it. The pane's non-composed scroll event never reaches the window capture listener, so the overlay can keep passing its sources the old client coordinates until another event triggers a render.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: remeasurement listens outside the shadow scroll event boundary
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

<!-- done: 15 findings, files read: 24 -->
