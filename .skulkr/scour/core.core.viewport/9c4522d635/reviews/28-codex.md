## Zoom-out fit shrinks axes even when the content already fits
- where: packages/core/src/core/viewport/fitViewToBounds.ts:115 (fitViewToBounds)
- scenario: Fit a 100 × 100 box in a 400 × 200 viewport with zero padding, current scale {x:3, y:2}, and zoom 'out'. The drawn 300 × 200 box already fits, but the default contain fit supplies 2 on both axes, reducing x from 3 to 2. The documented zoom-out behavior keeps the current scale where the bounds already fit.
- evidence: read
- severity: medium
- size: function
- cause: uniform fit scale used as the per-axis fit test
- confidence: sure

## The client-to-world instructions misplace nested viewports under CSS scaling
- where: packages/core/src/core/viewport/clientToWorld.ts:10 (clientToWorld)
- scenario: Follow the viewport-node instructions with a canvas whose client left is 100, whose ancestor scales it by 2, and whose viewport starts at canvas-local x=50. Adding the viewport rect's x to the canvas rect gives origin 150. Passing that origin and scale 2 maps the client point at the viewport's left edge (200) to local x=25 at identity view. The offset must be scaled before adding it to the client origin. The whole-canvas instructions also need the content origin for a canvas with border or padding.
- evidence: read
- severity: low
- size: line
- cause: documentation mixes client and canvas-local offsets
- confidence: sure

## The callout bounds example passes a pose where a path is required
- where: packages/core/src/core/viewport/sceneNodeClientRect.ts:14 (SceneNodeClientRectOptions.getWorldBounds)
- scenario: Adapt a rect-pose resolver as shown by returning boundsOfPath(p). A normal RectPose has no Path discriminator or path commands, so the example fails type checking. Returning the rect pose directly uses the helper's existing rotation and transform projection.
- evidence: read
- severity: low
- size: line
- cause: example conflates a pose with path geometry
- confidence: sure

## Starting a coast from a cancellation callback can orphan it
- where: packages/core/src/core/viewport/useDecayLoop.ts:188 (useDecayLoop.start)
- scenario: Start coast A whose onEnd('cancel') starts coast B, then replace A with coast C. start(C) invokes A's callback synchronously. start(B) installs B and requests its frame, then start(C) overwrites coastRef.current. B never ticks, its mix is never explicitly closed, and its onEnd never fires even though the hook accepted and replaced it.
- evidence: read
- severity: medium
- size: function
- cause: replacement overwrites a coast installed by a synchronous cancellation callback
- confidence: sure

## A refused camera tween changes the pending destination of the previous tween
- where: packages/core/src/core/viewport/useViewAnimation.ts:183 (createViewAnimation.animate)
- scenario: Animate toward x=100, then request x=200 with a custom interpolator factory that throws when set up for that target. The animator builds the path before interrupting the prior keyed tween, so it leaves the x=100 tween running. The viewport runner has already stored x=200 in targetRef, so target() reports x=200 and the next relative animation compounds from the refused request.
- evidence: read
- severity: medium
- size: function
- cause: destination published before the animator accepts the tween
- confidence: sure

## Switching animators can block a camera move while an additive animation runs
- where: packages/core/src/core/viewport/useViewAnimation.ts:181 (createViewAnimation.animate)
- scenario: Use viewTarget to run a shake on animator A, rerender the hook with animator B, and call animate while the shake is active. The stable API reuses the same target, still owned by A, and B rejects the tween because the target belongs to another animator. Canceling the runner's own key leaves the shake attached as documented.
- evidence: read
- severity: low
- size: design
- cause: stable target still owned by the previous animator
- confidence: sure

## A node overlay throws during server rendering before it can return null
- where: packages/core/src/core/viewport/useNodeOverlayFrame.ts:77 (useNodeOverlayFrame)
- scenario: Server-render a component using the hook, such as SceneGradientHandles with a normal container ref and no selected node. The scene subscription calls useSyncExternalStore without getServerSnapshot. React throws before the hook can return null for the unmeasured container, or forces a client-render fallback under a boundary.
- evidence: read
- severity: medium
- size: line
- cause: missing server snapshot for the scene subscription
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
<!-- done: 7 findings, files read: 23 -->
