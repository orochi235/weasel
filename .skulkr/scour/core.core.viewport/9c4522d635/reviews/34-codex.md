## Zoom-out fitting can leave bounds overflowing without changing the view scale
- where: packages/core/src/core/viewport/fitViewToBounds.ts:120 (fitViewToBounds)
- scenario: Fit a 100 × 100 box into a 200 × 100 viewport with zero padding, current scale 2, and `zoom: 'out', mode: 'fill'`. The fit check detects vertical overflow, but the fill target is 2 and both axes stay at 2, leaving half the height outside. The out policy promises to zoom out as far as needed when the current scale cannot fit the bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: overflow branch caps against a scale that can intentionally overflow
- confidence: sure

## fitSize can fit content wider than a positive fractional viewport
- where: packages/core/src/core/viewport/fitSize.ts:54 (fitSize)
- scenario: A CSS-sized preview shrinks to 0.5 × 100 px during a resize and fits 10 × 10 content with zero padding. The available width is raised to 1 px, so the content is 1 px wide and `panX` is −0.25 px. The content should fit inside the measured frame, as the other bounds-fit helper allows.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed padding floor exceeds the frame width
- confidence: sure

## A bounded coast skips edge recovery when released below the speed threshold
- where: packages/core/src/core/viewport/useDecayLoop.ts:198 (useDecayLoop)
- scenario: Use the documented bounded pan with a stop edge at x = 0. Drag to x = −10, hold still for more than the velocity window, and release. The viewport drag action passes zero velocity and the live position reader. The loop calls `onEnd('end')` without reading the out-of-bounds position or emitting a delta. The view remains outside even though the boundary contract promises recovery for a release outside that is not already moving in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: speed cutoff runs before checking the starting position
- confidence: sure

## Clamping one axis during a coast drops motion on the other axis
- where: packages/core/src/core/viewport/useDecayLoop.ts:157 (useDecayLoop)
- scenario: Fling diagonally against a vertical edge on a canvas with camera reach bounds. The viewport drag action reads the live view and adds each supplied delta, and the canvas clamps x while accepting y. On the next frame the glide advances, sees the x discrepancy, then restarts both axes from the live view at the current time. That frame emits no y motion even though y is free. The clamped x makes this repeat on alternate frames, so the free axis stutters and travels less far.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recuing both axes discards the elapsed displacement on the unaffected axis
- confidence: likely

## An outside write during a clamped additive animation shifts the resting camera
- where: packages/core/src/core/viewport/useViewAnimation.ts:166 (createLiveView)
- scenario: Start at x = 100 with a view channel that caps x at 105, as a bounded canvas does. An additive camera nudge currently contributes +10, so the channel displays x = 105. While the nudge runs, make an outside write that preserves that displayed x and pans only y. The rebase subtracts the full +10 from the displayed 105, establishing a new base of 95. When the nudge returns to zero, x lands at 95 even though the outside pan changed only y.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rebase uses the animator's unclamped contribution in place of the contribution displayed by the channel
- confidence: sure

## Parallax rect mapping preserves coordinate literal types after changing their values
- where: packages/core/src/core/viewport/parallax.ts:102 (rectToPlane, rectFromPlane)
- scenario: Keep an origin-aligned source rect as a const object `{ x: 0, y: 0, width: 10, height: 10 } as const`, then map it into a plane offset by 5 on x. The returned rect has x = 5, but its declared x type is still the literal 0, so TypeScript accepts it in a consumer that requires an origin-aligned rect. The result type should widen the four remapped fields while allowing metadata to retain its type.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return type retains input coordinate refinements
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

<!-- done: 6 findings, files read: 23 -->
