## Zoom-out fitting in fill mode can leave the bounds just as clipped
- where: packages/core/src/core/viewport/fitViewToBounds.ts:119 (fitViewToBounds)
- scenario: Fit a 200×100 bounds into 100×100 with zero padding, current scale 1, mode 'fill' and zoom 'out'. The width fails the fit check, but fill proposes scale 1, so the result still clips half the width despite 'out' promising to zoom out as far as needed to fit.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: containment check paired with fill scale
- confidence: sure

## Size fitting can choose a zoom that exceeds a subpixel viewport
- where: packages/core/src/core/viewport/fitSize.ts:54 (fitSize)
- scenario: A CSS layout gives the measured viewport width 0.5px and height 100px on the way to expanding. Fitting 1×1 content with no padding returns zoom 1 and panX -0.25, clipping half the content. The matching bounds fitter uses the actual width as the floor here and returns zoom 0.5.
- evidence: read
- severity: low
- fix:
- size: line
- cause: padded span floor exceeds viewport
- confidence: sure

## Small viewports can put the start-anchored fit entirely offscreen
- where: packages/core/src/core/viewport/fitViewToBounds.ts:131 (fitViewToBounds)
- scenario: A pane is 12px wide during a resize. Fit a 200px-wide box with the default 16px padding and 'start' anchoring. The available width falls back to 1px, but placement still puts the leading edge at screen x=16. The viewport shows no part of the box even though it has room to show its leading edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: anchor uses requested padding after sizing exhausts it
- confidence: sure

## The pure wheel reducer can zoom in on a zoom-out wheel event
- where: packages/core/src/core/viewport/wheelHandler.ts:90 (viewAfterWheel)
- scenario: Start at 5% after a fit with a custom minimum, then feed the public reducer a Ctrl+wheel event with deltaY=100. It clamps up to 10%. The canvas action for that same event widens the clamp from the current scale and leaves it at 5%.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reducer bypasses wheel gesture clamp widening
- confidence: sure

## Additive view animations keep calling a detached channel
- where: packages/core/src/core/viewport/useViewAnimation.ts:120 (useViewAnimationOn)
- scenario: Use a shared animator and start a shake on the documented viewTarget with a separate cancel key. Unmount the viewport mid-shake while the animator stays mounted. Cleanup cancels only the hook's own key. The shake retains the target and its channel setter and can still call it on subsequent frames.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unmount uses single-key cancellation
- confidence: sure

## Repeated layout clamping on one axis drops coast frames on the other
- where: packages/core/src/core/viewport/useDecayLoop.ts:157 (useDecayLoop)
- scenario: Fling a SceneCanvas diagonally toward the x edge of its configured viewBounds with room to continue in y. The drag action supplies a live position reader. The canvas clamps x, so on the next frame the coast sees a mismatch and re-cues both axes at that frame's time. The freshly cued glide reports zero displacement, dropping y's movement every time the preceding tick hit the x clamp.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: re-cue discards a full frame of displacement
- confidence: sure

## Bounded coast options permit a call that always throws
- where: packages/core/src/core/viewport/useDecayLoop.ts:48 (DecayLoopOptions)
- scenario: Start a coast with a velocity, onTick, viewBounds and boundary 'stop', leaving the two optional position fields absent. The call typechecks but always throws before starting. Selecting bounds and a boundary should require a position source in the options type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: optional fields omit the bounded variant's dependency
- confidence: sure

## Retained overlay projections can fall back to an older camera for the same node
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:98 (useNodeOverlayFrame)
- scenario: A drag retains toLocal from a valid frame at scale 1. The same node rerenders at scale 2 with a fresh inline view thunk reading the same camera. The hook publishes that invertible view. Collapse an axis before the retained callback is invoked again. It falls back to the scale-1 view under its old read key, although scale 2 is the last invertible camera the hook read for this node.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback identity includes the view thunk
- confidence: sure

## The wheel reducer's DOM input documentation gives the wrong units for mouse wheels
- where: packages/core/src/core/viewport/wheelHandler.ts:11 (WheelInput)
- scenario: A consumer follows the module comment that describes the DOM wheel deltas as screen pixels and passes deltaY=3 from a line-mode mouse wheel event. The reducer pans 3px at unit zoom. The dispatcher's input channel converts the same three lines to pixels before applying the viewport convention. The reducer's input contract needs to say that deltas have already been converted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: DOM delta units documented as pixels
- confidence: sure

## Files read

packages/core/src/core/viewport/checkInertia.ts
packages/core/src/core/viewport/clampView.ts
packages/core/src/core/viewport/clientToWorld.ts
packages/core/src/core/viewport/createVelocityTracker.ts
packages/core/src/core/viewport/fitSize.ts
packages/core/src/core/viewport/fitViewToBounds.ts
packages/core/src/core/viewport/homeView.ts
packages/core/src/core/viewport/interpolateView.ts
packages/core/src/core/viewport/parallax.ts
packages/core/src/core/viewport/sceneNodeClientRect.ts
packages/core/src/core/viewport/screenSlop.ts
packages/core/src/core/viewport/useCanvasSize.ts
packages/core/src/core/viewport/useDecayLoop.ts
packages/core/src/core/viewport/useFitOnce.ts
packages/core/src/core/viewport/useNodeOverlayFrame.ts
packages/core/src/core/viewport/useVelocityTracker.ts
packages/core/src/core/viewport/useViewAnimation.ts
packages/core/src/core/viewport/view.ts
packages/core/src/core/viewport/viewTransform.ts
packages/core/src/core/viewport/viewportWorldRect.ts
packages/core/src/core/viewport/wheelHandler.ts
packages/core/src/core/viewport/zoomAt.ts
packages/core/src/core/viewport/zoomBounds.ts

<!-- done: 9 findings, files read: 23 -->
