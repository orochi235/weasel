## Keyframe shorthand declarations never reach the properties they animate
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:38 (stopsOf)
- scenario: Animate SVG text with `from { font: 16px sans-serif } to { font: 32px sans-serif }`. The validator expands both declarations successfully, but the stops are stored under `font`, which produces no font-size track. CSS animates the font-size longhand from 16 to 32.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: shorthand expansion discarded after validation
- confidence: sure

## CSS path functions with uppercase names lose their geometry
- where: packages/svg/src/cssAnimation/cssGeometry.ts:23 (pathDataOfCss)
- scenario: A path styled with `d: PATH("M0 0 L20 20")` retains its attribute geometry, and a keyframe using the same spelling is rejected by the track reader. CSS function names are ASCII case-insensitive.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: case-sensitive function match
- confidence: sure

## Negative delays reset the phase of stepped easing
- where: packages/svg/src/cssAnimation/cssKeys.ts:48 (windowed)
- scenario: Import a 1s opacity ramp with `steps(4)` and a -100ms delay. Its first jump belongs at clip time 150ms. The cut samples the new start but keeps the original four-step easing over the remaining 900ms, placing the first jump at 225ms.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: clipping only remaps cubic Bézier easings
- confidence: sure

## Fractional iterations turn a stepped tail into a ramp
- where: packages/svg/src/cssAnimation/cssKeys.ts:69 (laidOut)
- scenario: Run an opacity ramp for 1.5 iterations, with a 1s duration and `steps(4)`. In the final half pass, opacity should stay at 0 until clip time 1250ms. The synthesized final key has value 0.5 and no easing, so the partial pass starts interpolating as soon as it begins.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: cut easing drops multi-step functions
- confidence: sure

## Fractional path morphs freeze at the preceding keyframe
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate `d` linearly from `path("M0 0 L10 0")` to `path("M0 0 L30 0")` for half an iteration and fill forwards. The CSS path should end at length 20. The endpoint sampler treats every path as a hold, emits the original length-10 path at the fractional endpoint and freezes it there. The binder already supports interpolation for matching commands.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts
- size: function
- cause: layout treats interpolable path strings as discrete
- confidence: sure

## Expired finite repeats still allocate a key for every iteration
- where: packages/svg/src/cssAnimation/cssKeys.ts:113 (repeatsOf)
- scenario: Import a 10ms opacity loop with a generated finite count of 1000000, a -10000s delay and forwards fill. It only needs its final value, but repeatsOf declines to compact it because its loop would end before time zero. laidOut builds and copies millions of keys before returning one at time zero.
- evidence: read
- severity: low
- fix: packages/svg/src/cssAnimation/cssStack.ts
- size: function
- cause: expired run is expanded before clipping
- confidence: sure

## Scientific notation is rejected in animation times and iteration counts
- where: packages/svg/src/cssAnimation/cssTiming.ts:43 (cssTime)
- scenario: A generated SVG writes `animation: fade 1e3ms linear`, or sets `animation-iteration-count: 1e1`. CSS parses these as 1s and ten iterations respectively. The importer rejects the declarations, losing the shorthand animation or falling back to one iteration.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: timing parsers use incomplete CSS number patterns
- confidence: sure

## A CSS translate with a nonzero unitless operand wins the cascade
- where: packages/svg/src/cssAnimation/cssTransformList.ts:31 (lengthOf)
- scenario: On an SVG rect with `transform="translate(30 0)"`, add `style="transform:translate(10)"`. The invalid CSS declaration should fall through to the SVG attribute. The CSS reader accepts 10 as a length and draws the rect at x=10.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: CSS and SVG share permissive length parsing
- confidence: sure

## CSS transform lists accept commas between functions
- where: packages/svg/src/cssAnimation/cssTransformList.ts:77 (transformListOf)
- scenario: With a valid transform attribute and `style="transform: translateX(10px), scale(2)"`, the CSS transform should be ignored. The SVG list separator is accepted in CSS mode, so the invalid style overrides the attribute.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: transform-list separator shared between grammars
- confidence: sure

## Accumulating transform matrices falls back to multiplication
- where: packages/svg/src/cssAnimation/cssTransformList.ts:200 (accumulated)
- scenario: Accumulate a keyframe `matrix(3,0,0,3,0,0)` onto an underlying `matrix(2,0,0,2,0,0)`. The function refuses even this decomposable pair, so the fallback concatenates them for scale 6. Accumulation of their decomposed scale components yields scale 4.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts
- size: function
- cause: decomposed matrix accumulation is skipped
- confidence: sure

## Stroke-box origins miss the tip of a mitered stroke
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:55 (userBoxOf)
- scenario: Rotate an acute stroked triangle around `left center` with `transform-box: stroke-box`. An acute left-facing miter can extend multiple stroke half-widths past the path's leftmost point. The importer grows the fill bounds by one half-width and rotates around a point inside the actual stroke box.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: stroke bounds estimated by fixed padding
- confidence: sure

## A group's fill-box encloses rotated child rectangles that were never drawn
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:55 (userBoxOf)
- scenario: Put a circle in a group, give the circle `transform-origin: center; transform-box: fill-box; transform: rotate(45deg)`, and rotate the group with `transform-box: fill-box; transform-origin: left center`. The circle's geometry has the same bounds after its rotation, but transforming its bounding-square corners makes the group's computed box wider by a factor of sqrt(2), moving the group's pivot.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: bounding boxes transformed in place of geometry
- confidence: sure

## Step-start shows the unstepped value at an active key boundary
- where: packages/svg/src/cssAnimation/cssKeys.ts:20 (passKeys)
- scenario: An opacity animation from 0 to 1 using `step-start` should show 1 as soon as its active interval begins. A seek to its exact start returns 0 because passKeys emits the raw start value and the sampler returns an exact key before consulting outgoing easing. A seek just after the boundary returns 1.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts
- size: function
- cause: active boundary stores the raw keyframe value
- confidence: sure

## Display animations wait until halfway to show a previously hidden element
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: With linear keyframes from `display: none` to `display: inline`, CSS shows the SVG element throughout the interior of the animation. The importer generates an ordinary numeric ramp and the display target stays hidden until its value reaches 0.5. In the other direction it hides halfway through instead of at the end.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts
- size: function
- cause: display's special discrete endpoints use numeric interpolation
- confidence: sure

## An initial animation name can start a quoted keyframe rule
- where: packages/svg/src/cssAnimation/cssAnimationList.ts:10 (animationsOf)
- scenario: Define `@keyframes "initial"` and give a rect `animation-name: initial; animation-duration: 1s`. CSS resets the name to none, while the importer interprets the unquoted keyword as the name string and starts the quoted rule.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: CSS-wide name keyword treated as an animation identifier
- confidence: sure

## The outer SVG's center origin has no viewport
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:82 (viewBoxOf)
- scenario: Import an outer `<svg viewBox="0 0 200 100" style="transform: rotate(90deg); transform-origin: center">`. The root establishes the reference viewport and its center is (100, 50). The viewBox reader starts at the parent, gets no viewport and the root transform rotates around (0, 0).
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: reference viewport lookup omits the root itself
- confidence: sure

## A valid CSS transform origin in em falls back to zero
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:99 (along)
- scenario: On a rect with `font-size: 20px; transform-origin: 2em 1em; transform: rotate(90deg)`, CSS rotates around (40, 20). The import only accepts px and percentages, reports an unreadable origin and rotates around (0, 0), despite the shared length reader supporting em.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: origin uses a separate length parser
- confidence: sure

## An invalid CSS transform clears a valid lower-priority transform
- where: packages/svg/src/cssAnimation/cssGeometry.ts:41 (transformOf)
- scenario: A rect has `transform="translate(30 0)"` and `style="transform: rotate()"`. CSS rejects the invalid declaration and keeps the presentation transform. The cascade passes the invalid value to transformOf, which falls back to the identity matrix and drops the 30-unit translation.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/properties.ts
- size: function
- cause: invalid transforms survive cascade validation
- confidence: sure

## A discrete path change blends incompatible command coordinates
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate linearly between `path("M 10 10 L 40 10")` and `path("M 100 100 Q 120 150 150 100")`. CSS holds the original path until the midpoint because the command lists differ. The imported track still interpolates at runtime through the binder's numeric axes, so even before the command switches its move-to point travels towards (100, 100).
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts, packages/svg/src/binder/smilGeometry.ts
- size: function
- cause: discrete path segments are only flagged during layout
- confidence: sure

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

<!-- done: 19 findings, files read: 10 -->
