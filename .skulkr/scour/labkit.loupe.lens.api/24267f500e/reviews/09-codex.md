## New lenses miss the last pointer position in iframes inside open shadow roots
- where: packages/labkit/src/loupe/lens/framePointers.ts:59 (trackFramePointers)
- scenario: Move into a same-origin iframe nested in a web component's open shadow root, then add a lens. The outer pointerover listener sees the host as its target and never attaches to the iframe document. The API opens the lens at an old pointer position or at the lab center instead of at the pointer.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: retargeted pointer event
- confidence: sure

## Removed shadow trees stay watched for the life of the lab body
- where: packages/labkit/src/loupe/lens/shadowScrolls.ts:8 (watchShadowScrolls)
- scenario: Repeatedly mount and unmount a trial containing an open-shadow custom element while keeping the lab body mounted. The watcher retains each removed shadow root, its observer, and its scroll listener until the lab body is detached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: additions tracked without removals
- confidence: sure

## The live frame copy drops open shadow content
- where: packages/labkit/src/loupe/lens/frameCopy.ts:66 (copyFrameDocument)
- scenario: Aim a Live lens at text rendered inside an ordinary open shadow root of a custom element in a same-origin trial frame. The hit test reaches the text's shadow tree, but importing the document omits shadow roots created without clonable enabled. The destination frame also runs no script to recreate them, leaving the custom element empty in the lens.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/copyState.ts
- size: design
- cause: document import omits ordinary shadow roots
- confidence: sure

## The lab tracks iframe pointer coordinates without moving the active Follow lens
- where: packages/labkit/src/loupe/lens/useLabBody.ts:41 (useLabBody)
- scenario: Turn on the lab toolbar's latched Glass lens and move across a plain same-origin trial iframe. Frame moves update the ref used to place a new lens, but the existing lens does not move with them. LensActions feeds follow from a dispatcher on the outer lab body, which cannot receive the inner document's pointer moves.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/LensActions.tsx, packages/labkit/src/loupe/lens/LabLoupe.tsx
- size: design
- cause: frame moves bypass follow dispatch
- confidence: sure

## Nested frame magnification uses the wrong axes after a quarter turn
- where: packages/labkit/src/loupe/lens/intoFrames.ts:74 (frameViewAt)
- scenario: Put an iframe rotated by 90 degrees inside an outer frame stretched 2× horizontally and 1× vertically. The inner document's x-axis runs vertically in the outer viewport and should have length scale 1, with its y-axis scaled by 2. The function returns x=2 and y=1, so the Live copy uses the wrong magnification around the correctly mapped reticle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/cloneSource.ts
- size: design
- cause: multiplies axis lengths before composing transforms
- confidence: sure

## Difference discards real vertical pixel changes in non-square captures
- where: packages/labkit/src/loupe/lens/difference.ts:59 (pixelsOf)
- scenario: Compare two Pixels captures from a backing store with twice as many pixels per host px vertically as horizontally, as produced by pixelSource for a stretched canvas. Change only a row omitted by nearest-neighbor downsampling. Difference reports zero changed pixels because it resamples both captures to the horizontal DPR before comparing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scalar DPR used for both capture axes
- confidence: sure

## A lifted popover copy stays behind a sibling stacking context
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:116 (TopLayerCopies.mirror)
- scenario: Show a popover inside a transformed panel and let it overlap an adjacent panel with a higher stacking order. The browser paints the popover above both panels. The lens gives the copied popover a large z-index but leaves it inside the transformed panel's stacking context, so the adjacent panel still covers it.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: z-index cannot escape ancestor stacking context
- confidence: sure

## A rotated ancestor swaps the correction used to size a top-layer copy
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:79 (place)
- scenario: Open a rectangular popover under an ancestor that rotates its contents 90 degrees. The source is in the top layer and escapes that transform. For a 200×100 source and a 100×200 copy, the sizing correction doubles the copy's local x scale and halves local y, yielding a 50×400 client box. The position correction can move that box but cannot restore the source's size.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: client dimensions applied to local scale axes
- confidence: sure

## Canceling a zoom drag can overwrite a newer zoom action
- where: packages/labkit/src/loupe/lens/zoomWrites.ts:64 (createZoomWrites)
- scenario: Start a rim drag at 4×, drag to 8×, then apply the lens zoom-in action to the same lens while the edit is open. Cancel the rim drag. The version check notices the intervening edit, but its fallback writes 4× over the newer action, contrary to LensZoom's promise to preserve other scene edits.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cancel restores the starting value over later writes
- confidence: sure

## The lens API hook keeps the first attachment after the host replaces it
- where: packages/labkit/src/loupe/lens/useLensApi.ts:12 (useLensApi)
- scenario: Rerender a host with the same lens scene and a new LensOverlay attachment using a different camera. The overlay draws through the new camera while add and follow still project through the old attachment, and any active hold keeps watching the old camera. The hook reads the latest refs only when it rebuilds the API after disposal or a scene change.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/lensApi.ts
- size: design
- cause: refs captured at API construction
- confidence: sure

## Releasing a Glass hold can republish it and lose its cleanup handle
- where: packages/labkit/src/loupe/lens/lensApi.ts:232 (createFollowHolds)
- scenario: Start a body resize on a Glass lens, then let an API Follow hold publish over that resize preview. Move the resize again so the underlying preview has a different size, then release the Follow hold before the resize ends. Dropping the hold synchronously notifies the override subscriber while its record is still in the map. Refresh reads the newly exposed size and publishes the hold again. Release then deletes the record, leaving the republished override behind.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release notifies before removing the hold record
- confidence: sure

## A stationary pointer loses its Glass alignment when the lab scrolls
- where: packages/labkit/src/loupe/lens/lensApi.ts:249 (createFollowHolds)
- scenario: Latch a Glass lens in a lab on a scrollable page and wheel-scroll the page while keeping the pointer still. The hold retains the original client coordinates but only reprojects them on scene, override, or camera notifications. Moving the lab's frame in the page shifts the lens off the pointer until another move reaches Follow.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/lens/watchMoves.ts
- size: function
- cause: held point ignores frame position changes
- confidence: sure

## A narrow square lens captures presses outside its split interior
- where: packages/labkit/src/loupe/lens/lensHitBoxes.ts:40 (seamBox)
- scenario: Resize a square split lens to 60 CSS px wide and drag its seam to the 5% stop. The seam is 3 px from the edge, but its strip reaches 4 px on either side. After deselection a press in the 1 px outside the lens goes to the seam instead of the trial.
- evidence: read
- severity: low
- fix:
- size: line
- cause: square seam strip is not intersected with the interior
- confidence: sure

## Overlapping popover copies paint in DOM order instead of opening order
- where: packages/labkit/src/loupe/lens/topLayerCopy.ts:26 (TopLayerCopies.mirror)
- scenario: Open two overlapping manual popovers that are siblings and open the earlier DOM sibling last. It is on top in the source document. The copies get the same z-index, so the later DOM sibling paints over it in the lens.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a shared z-index loses top-layer ordering
- confidence: sure

## Wheel forwarding bypasses a hidden scroller's overscroll containment
- where: packages/labkit/src/loupe/lens/scrollByWheel.ts:69 (holdsChain)
- scenario: Wheel over a lens covering an overflow-hidden panel with overscroll-behavior: contain inside a scrollable trial. The panel cannot scroll by wheel, but it is a scroll container and its containment should stop the chain. The helper skips containment for hidden overflow and scrolls an ancestor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: user-scrollable styles used as the scroll-container test
- confidence: likely

## Files read

packages/labkit/src/loupe/lens/difference.ts
packages/labkit/src/loupe/lens/frameCopy.ts
packages/labkit/src/loupe/lens/framePointers.ts
packages/labkit/src/loupe/lens/intoFrames.ts
packages/labkit/src/loupe/lens/lensActionDefs.ts
packages/labkit/src/loupe/lens/lensActionFactory.ts
packages/labkit/src/loupe/lens/lensApi.fixture.ts
packages/labkit/src/loupe/lens/lensApi.ts
packages/labkit/src/loupe/lens/lensBoxStyle.ts
packages/labkit/src/loupe/lens/lensCells.ts
packages/labkit/src/loupe/lens/lensHitBoxes.ts
packages/labkit/src/loupe/lens/lensScene.ts
packages/labkit/src/loupe/lens/lensShapes.ts
packages/labkit/src/loupe/lens/lensTypes.ts
packages/labkit/src/loupe/lens/lensZoomTrack.ts
packages/labkit/src/loupe/lens/pixelGrid.ts
packages/labkit/src/loupe/lens/reticleFollower.ts
packages/labkit/src/loupe/lens/scrollByWheel.ts
packages/labkit/src/loupe/lens/shadowScrolls.ts
packages/labkit/src/loupe/lens/topLayerCopy.ts
packages/labkit/src/loupe/lens/useCaptureDelay.ts
packages/labkit/src/loupe/lens/useCaptures.ts
packages/labkit/src/loupe/lens/useFocusReports.ts
packages/labkit/src/loupe/lens/useLabBody.ts
packages/labkit/src/loupe/lens/useLabSwitch.ts
packages/labkit/src/loupe/lens/useLensApi.ts
packages/labkit/src/loupe/lens/useLensCanvasTarget.ts
packages/labkit/src/loupe/lens/useLensRemeasure.ts
packages/labkit/src/loupe/lens/useLensShapes.ts
packages/labkit/src/loupe/lens/useWheelPassThrough.ts
packages/labkit/src/loupe/lens/watchMoves.ts
packages/labkit/src/loupe/lens/zoomWrites.ts

<!-- done: 15 findings, files read: 32 -->
