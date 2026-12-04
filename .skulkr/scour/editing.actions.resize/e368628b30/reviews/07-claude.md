## Aspect-locked minimum clamp returns null while an axis is still under its minimum
- where: packages/editing/src/actions/resize/behaviors/clampMinSize.ts:47 (clampToMinSizeKeepingAspect)
- scenario: `scale` is the larger of the driven axes' ratios, and the function returns `null` when `next === scale`, as if every axis already sat at that one factor. They often don't: `nextFrame` keeps the aspect of the *inked* box (`aspectPointer` and `edgeAspect` use `drawnStart = outsetBox(bounds, extents)`), but the clamp measures ratios on the un-inked `box.bounds`. Example: a lone stroked rect, 100×10 un-inked, 5 units of ink on each side (110×20 drawn), `data.minSize = { width: 0, height: 4 }`. Shift-drag its corner to half size: drawn 55×10, so un-inked 45×0. Ratios are x 0.45 and y 0, so `scale` = 0.45 and `least` = 0.4. `next = max(0.45, 0.4)` = 0.45 = `scale`, so it returns null and the box commits with height 0, under its 4-unit minimum. The same happens whenever a policy constraint or a snap leaves the two axes at different factors. It should clamp every axis below its minimum, not only check the largest ratio.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/resize/behaviors/clampMinSize.ts
- size: function
- cause: null test compares only the largest-ratio axis
- confidence: likely

## Shift on an edge handle un-flips the free axis of a box stored flipped
- where: packages/editing/src/actions/resize/aspect.ts:12 (edgeAspect)
- scenario: a bare-AABB pose is allowed to carry a flip as negative width/height (commit.ts keeps the signed pose "as the only carrier of the flip"), and `getBounds` passes it through signed. If you Shift-drag the top or bottom edge of a box stored with width −100, `edgeAspect` computes `width = Math.abs(b.height * ratio)`, which is positive, and recenters the box on it. `leafPose` then remaps from `src.width = −100` to `dst.width = +100`, so the node mirrors horizontally the moment Shift is held. `clampToMinSizeKeepingAspect` keeps the free axis's sign (`signOf(a.extent)`), and `clampToMinSize` keeps `origin`'s sign, so the two paths answer differently. The free axis should keep `origin`'s sign.
- evidence: read
- severity: low
- size: line
- cause: Math.abs drops origin's sign on the free axis
- confidence: likely

## Files read
packages/editing/src/actions/resize/action.ts
packages/editing/src/actions/resize/aspect.ts
packages/editing/src/actions/resize/behaviors/clampMinSize.ts
packages/editing/src/actions/resize/behaviors/index.ts
packages/editing/src/actions/resize/boxFrame.ts
packages/editing/src/actions/resize/capture.ts
packages/editing/src/actions/resize/commit.ts
packages/editing/src/actions/resize/frame.ts
packages/editing/src/actions/resize/held.ts
packages/editing/src/actions/resize/index.ts
packages/editing/src/actions/resize/minimum.ts
packages/editing/src/actions/resize/replay.ts
packages/editing/src/actions/resize/ruleBounds.ts
packages/editing/src/actions/resize/session.ts

<!-- done: 2 findings, files read: 14 -->
