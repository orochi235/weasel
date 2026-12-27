## Easing in a separate block at the same offset is lost
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:46 (stopsOf)
- scenario: Write `50% { opacity: .5 } 50% { animation-timing-function: steps(2) }` → the segment from 50% uses the animation's default easing. CSS merges the two blocks at 50% and applies the steps easing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: easing is resolved per block before duplicate offsets cascade
- confidence: sure

## An animation overrides an important author declaration
- where: packages/svg/src/cssAnimation/cssAnimation.ts:123 (movedBy)
- scenario: Apply `opacity: .5 !important; animation: fade 1s linear both` with opacity keyframes at 0 and 1 → the clip varies opacity even though the important declaration wins throughout. The importer uses the cascaded value only as the animation's rest value.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts
- size: design
- cause: animation eligibility ignores the winning declaration's importance
- confidence: sure

## A fractional last pass straightens the retained part of a linear() curve
- where: packages/svg/src/cssAnimation/cssKeys.ts:79 (laidOut)
- scenario: Run opacity from 0 to 1 with `animation: fade 1s linear(0, 0 25%, 1) .5 forwards` → at 250 ms the import has already interpolated toward the 500 ms sample, while CSS still shows 0. The cut correctly samples the endpoint but loses the internal timing breakpoint.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: cut easing supports Béziers and single-step holds only
- confidence: sure

## A negative delay moves the remaining jumps of a steps() animation
- where: packages/svg/src/cssAnimation/cssKeys.ts:53 (windowed)
- scenario: Animate opacity from 0 to 1 with `fade 1s steps(4) -300ms forwards` → the import starts at .25 but distributes four fresh steps over the remaining 700 ms, putting the first jump at 175 ms. CSS jumps to .5 at 200 ms into playback.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: the retained segment keeps the original untrimmed step easing
- confidence: sure

## Explicit initial animation-name is looked up as a keyframe name
- where: packages/svg/src/cssAnimation/cssAnimationList.ts:15 (animationsOf)
- scenario: Set `animation: initial` or `animation-name: unset` → the import warns that no keyframes named initial or unset exist and can assign an ID to the element. Both keywords resolve to the initial name none.
- evidence: read
- severity: low
- fix:
- size: line
- cause: CSS-wide keywords are passed directly to the name parser
- confidence: sure

## Display animations hide content halfway through its exit
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate `display: inline` to `display: none` over one second with linear easing → the binder hides the shape once the interpolated value drops below .5. CSS keeps it visible until the end of the segment.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts
- size: function
- cause: display is interpolated as a generic numeric value
- confidence: sure

## A compatible path morph freezes at the wrong shape after a fractional iteration
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate `d: path("M0 0 L10 0")` to `d: path("M0 0 L30 0")` with a linear half iteration and forwards fill → the cut key holds the original length-10 line instead of the length-20 line. The binder can interpolate matched commands, but the layout cut only sees a held string.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: path interpolation is unavailable when the layout samples a cut
- confidence: sure

## Invalid unitless CSS geometry erases valid lower-priority CSS
- where: packages/svg/src/cssAnimation/cssGeometry.ts:34 (geometryAttribute)
- scenario: A rect has attribute `x="5"` and inline CSS `x: 20px; x: 30` → it is drawn at 5 instead of 20. The cascade keeps the invalid CSS length and this reader falls directly back to the attribute.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts
- size: function
- cause: invalid geometry is detected after cascade candidates are discarded
- confidence: sure

## The view-box transform reference drops the viewBox offset
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:82 (viewBoxOf)
- scenario: A rect under `viewBox="100 50 200 100"` rotates with `transform-origin: center; transform-box: view-box` → the importer pivots at (100, 50); CSS pivots at (200, 100) in user coordinates.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: viewport lookup retains size only and the reference box assumes zero origin
- confidence: sure

## A butt-capped line gets an oversized stroke-box along its length
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:61 (userBoxOf)
- scenario: Use a horizontal line from x=0 to x=100 with stroke-width 20 and the default butt caps, then apply `transform-box: stroke-box; transform: translateX(100%)` → the importer shifts it 120 units. The painted stroke is 100 units wide.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: stroke bounds are estimated with an isotropic outset
- confidence: sure

## A rotated circle makes its group's fill-box too large
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:73 (userBoxOf)
- scenario: Put a radius-10 circle in a group, rotate the circle 45 degrees around its center, and apply `transform-box: fill-box; transform: translateX(100%)` to the group → it shifts by roughly 28.3 units instead of 20. Rotating the circle does not change its bounds.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child bounding rectangles are transformed instead of bounding transformed geometry
- confidence: sure

## Valid percentage scale functions cancel the entire transform animation
- where: packages/svg/src/cssAnimation/cssTransformList.ts:52 (functionOf)
- scenario: Animate from `scale(100%)` to `scale(150%)` → the importer drops the transform track, although CSS accepts percentage scales and interpolates from 1 to 1.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale arguments use a number-only reader
- confidence: sure

## Signed iteration counts invalidate otherwise valid animations
- where: packages/svg/src/cssAnimation/cssTiming.ts:190 (iterationCount)
- scenario: Write `animation: fade 1s +2` → the shorthand is rejected even though +2 is a CSS number and requests two iterations. The same token in the longhand is also rejected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: iteration count uses an unsigned decimal grammar
- confidence: sure

## Incompatible path keyframes interpolate coordinates before switching commands
- where: packages/svg/src/cssAnimation/cssStack.ts:57 (sampledOf)
- scenario: Animate `d` linearly from `path("M0 0 L10 0")` to `path("M0 0 Q20 20 30 0")` → the binder's fallback axes change the line's coordinates before the midpoint. CSS holds the whole line until halfway, then switches to the whole quadratic because the command lists differ.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilPathData.ts
- size: function
- cause: the CSS clip omits the path interpolator and blends the binder's numeric axes
- confidence: sure

## A percentage origin on the root SVG falls back to zero
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:83 (viewBoxOf)
- scenario: Animate rotation on the root SVG with `viewBox="0 0 200 100"` and `transform-origin: center` → the reference-box lookup starts at the root's parent and finds no viewport. The importer pivots about (0, 0) instead of (100, 50).
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: transform reference boxes reuse the ancestor-only geometry-percentage lookup
- confidence: sure

## Unitless CSS translations are treated as valid transform values
- where: packages/svg/src/cssAnimation/cssTransformList.ts:31 (lengthOf)
- scenario: Animate `from { transform: translateX(10px); transform: translateX(20) }` → the import starts from 20 units. CSS rejects the nonzero unitless length and retains the first declaration.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeyframes.ts, packages/svg/src/cascade/shorthands.ts
- size: function
- cause: transform lengths accept SVG attribute syntax on the CSS path and are not validated before declaration selection
- confidence: sure

## Generated animation IDs can activate author selectors
- where: packages/svg/src/cssAnimation/cssAnimation.ts:145 (readCssAnimations)
- scenario: Animate an anonymous rect followed by another rect and style `[id] + rect { opacity: .2 }` → the importer adds an ID to the first rect, allowing that selector to match the second rect during its cascade. The source selector does not match.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parse.ts, packages/svg/src/cascade/cascade.ts
- size: design
- cause: an internal target identifier is stored in the authored DOM before style resolution completes
- confidence: likely

## Files read

packages/svg/src/cssAnimation/cssAnimation.ts
packages/svg/src/cssAnimation/cssAnimationList.ts
packages/svg/src/cssAnimation/cssGeometry.ts
packages/svg/src/cssAnimation/cssKeyframes.ts
packages/svg/src/cssAnimation/cssKeys.ts
packages/svg/src/cssAnimation/cssStack.ts
packages/svg/src/cssAnimation/cssTiming.ts
packages/svg/src/cssAnimation/cssTransformBox.ts
packages/svg/src/cssAnimation/cssTransformList.ts
packages/svg/src/cssAnimation/cssTransformTrack.ts

<!-- done: 17 findings, files read: 10 -->
