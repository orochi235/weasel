## A keyframe can animate a presentation attribute that CSS leaves alone
- where: packages/svg/src/cssAnimation/cssAnimation.ts:41 (valuesMoved)
- scenario: A circle with `r="10"` and `animation: grow 1s forwards` whose keyframes set `r: 20px` and `x: 50px` gets a track for `x` as well as `r`. More directly, a line's keyframes can set `x2: 40px` and the importer changes its endpoint through the SMIL attribute reader. SVG exposes `x2` as an attribute, so the browser leaves the endpoint at its original value.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: SMIL attribute support used as CSS property support
- confidence: sure

## A CSS path string reaches the SVG path reader with its escapes intact
- where: packages/svg/src/cssAnimation/cssGeometry.ts:25 (pathDataOfCss)
- scenario: A stylesheet uses `d: path("M0 0\20 L20 0")` to encode a space in the path string. The capture returns the literal backslash and digits, so both static geometry and animation keyframes receive different path data from the decoded `M0 0 L20 0`.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: quoted CSS string captured without decoding
- confidence: sure

## Keyframe easing lists can erase a usable easing in the same block
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:46 (stopsOf)
- scenario: A keyframe contains `opacity: 0; animation-timing-function: ease-in; animation-timing-function: linear, ease-out`. The list passes the longhand validator, but parsing the entire list with the single-function reader returns null. CSS keyframes use the first timing function of the list, so the outgoing segment should be linear instead of using the animation's default ease.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: longhand list read as one function
- confidence: likely

## Fractional path morphs freeze at the preceding keyframe value
- where: packages/svg/src/cssAnimation/cssKeys.ts:42 (valueAt)
- scenario: A linear forwards animation from `d: path("M0 0L10 0")` to `d: path("M0 0L30 0")` runs for half an iteration. The fractional endpoint is written as `M0 0L10 0` because path tracks set `lerps` false for layout. The compatible paths should finish and fill at `M0 0L20 0`.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts
- size: design
- cause: clip layout cannot sample the path interpolator
- confidence: sure

## Cutting a stepped or piecewise-linear easing moves its jumps and bends
- where: packages/svg/src/cssAnimation/cssKeys.ts:54 (windowed)
- scenario: `animation: fade 1s steps(4) -250ms forwards`, from opacity 0 to 1, starts at 0.25. The next jump of the original curve is at 250ms after the clip starts. The importer reapplies four steps over the remaining 750ms, so its next jump lands at 187.5ms and reaches the wrong opacity. Fractional iteration cuts likewise drop or reuse the full easing instead of keeping its prefix.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: design
- cause: easing subdivision only handles cubic curves and simple holds
- confidence: sure

## A large negative delay can force expansion of every elapsed iteration
- where: packages/svg/src/cssAnimation/cssKeys.ts:118 (repeatsOf)
- scenario: Import `animation: fade 10ms linear -999.995s 100000 forwards`. The run has only 5ms left at clip time zero, but the candidate repeat window ends before zero, so `repeatsOf` declines it. `laidOut` allocates keys for 100,000 passes and then discards the elapsed keys. The cost grows with the already elapsed iteration count even though the visible clip stays the same size.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: elapsed whole periods skipped only when a repeat window survives
- confidence: sure

## An animation overrides a property's important declaration
- where: packages/svg/src/cssAnimation/cssAnimation.ts:122 (movedBy)
- scenario: A rule sets `opacity: .8 !important; animation: fade 1s linear forwards`, with fade moving opacity from 0 to 1. The importer emits and plays an opacity track. The important declaration outranks the animation in CSS, so the opacity should stay at .8 throughout.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts
- size: design
- cause: animation import ignores the importance of the winning declaration
- confidence: sure

## Display keyframes switch halfway to or from none
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: A rectangle animates from `display: none` to `display: inline` over one second with linear easing. The clip interpolates from 0 to 1 and its display binder hides the rectangle until the value reaches .5. CSS shows it throughout the active interval. In the opposite direction the rectangle should remain visible until the end, but the importer hides it halfway through.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: display encoded as an ordinary interpolating number
- confidence: sure

## Animation time and count readers reject valid CSS numeric forms
- where: packages/svg/src/cssAnimation/cssTiming.ts:43 (cssTime)
- scenario: A generated stylesheet sets `animation: fade 1e3ms linear`. The browser runs a one-second fade, while the time token fails the shorthand parser and drops the declaration. The same numeric-grammar mismatch rejects `animation-iteration-count: +2` and exponent notation in `linear()` points.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: separate incomplete CSS number patterns
- confidence: sure

## A container's fill box expands when a circular child rotates
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:69 (userBoxOf)
- scenario: A group has one circle centered at zero with radius 10 and a 45-degree rotation. With `transform-box: fill-box; transform: translateX(100%)` on the group, the importer translates it by about 28.28 units because it rotates the corners of the circle's local bounding square. The circle still spans 20 units after rotation, so the translation should be 20.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: transformed local bounding rectangles used in place of transformed geometry
- confidence: sure

## Stroke-box ignores the extent of miter joins
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:61 (userBoxOf)
- scenario: A stroked triangle with points `0,20 10,0 20,20`, stroke width 4, and miter joins uses `transform-box: stroke-box; transform-origin: top center; transform: scale(2)`. Half-width padding puts its origin at y = -2. The miter at the top extends to about y = -4.47, so the transform pivots too low.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: stroke bounds approximated by uniform half-width padding
- confidence: sure

## An SVG viewport element's percentage transform cannot use its own box
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:83 (viewBoxOf)
- scenario: An outer SVG declares `viewBox="0 0 200 100"` and `transform: translateX(50%)`. The lookup starts above the SVG and returns no viewport, so the transform is rejected and the import draws it unmoved. The SVG supplies a 200-unit viewport reference box and should translate by 100 units.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: ancestor-only viewport lookup reused for transforms
- confidence: sure

## Nonzero unitless translations in CSS replace valid SVG transforms
- where: packages/svg/src/cssAnimation/cssTransformList.ts:31 (lengthOf)
- scenario: A rectangle with `transform="translate(5)"` also has `style="transform: translateX(20)"`. The importer treats 20 as a CSS length and moves it 20 units. The CSS declaration is invalid, so the browser keeps the five-unit presentation transform. The same parser also accepts commas between CSS transform functions, where the CSS list uses whitespace.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/properties/properties.ts
- size: function
- cause: SVG syntax leaks into CSS validation and invalid CSS masks the attribute
- confidence: sure

## A default origin on the outer SVG is treated as the top-left corner
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:112 (transformOriginOf)
- scenario: An outer SVG with `viewBox="0 0 200 100"` has `transform: scale(2)` and omits `transform-origin`. The importer scales about (0,0), while the outer SVG's default center origin should keep (100,50) fixed.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: the ordinary SVG element origin default is applied to the outer SVG
- confidence: sure

## Animations on omitted elements produce targets the SVG binder cannot bind
- where: packages/svg/src/cssAnimation/cssAnimation.ts:140 (readCssAnimations)
- scenario: A rectangle inside a `<g style="display:none">` has an opacity animation. The CSS reader emits a track for the rectangle, but the normal SVG parse omits the group and its descendants. Binding the returned clip to the imported scene then throws for the missing opacity target. The hidden subtree should contribute no playable track.
- evidence: read
- severity: medium
- fix: packages/svg/src/read/parse.ts
- size: design
- cause: animation collection ignores whether the render walk retains its targets
- confidence: sure

## A malformed transform declaration deletes a valid keyframe transform
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:42 (stopsOf)
- scenario: A start block contains `transform: translateX(10px); transform: rotate(bogus)`, followed by an end block with `transform: translateX(30px)`. The longhand validation admits both start declarations, so the malformed one replaces the valid stop. The transform reader then drops the whole animation. CSS ignores the malformed declaration and animates from 10px to 30px.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/properties.ts, packages/svg/src/cssAnimation/cssTransformList.ts
- size: function
- cause: transform validity checked only after keyframe declarations collapse
- confidence: sure

## An explicit initial value causes a numeric animation to be dropped
- where: packages/svg/src/cssAnimation/cssAnimation.ts:49 (valuesMoved)
- scenario: With `opacity: .3` on a rectangle, `from { opacity: initial } to { opacity: .2 }` should start at opacity 1. The SMIL number reader receives the literal `initial`, rejects it, and the importer drops the entire opacity track.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/underlyingValue.ts
- size: design
- cause: keyframe CSS-wide keywords passed to literal value readers
- confidence: sure

## A transform-origin error discards a box that percentage translation needs
- where: packages/svg/src/cssAnimation/cssAnimation.ts:81 (transformMoved)
- scenario: A rectangle in a 200-unit viewBox uses `transform-origin: initial` and animates to `translateX(50%)`. The origin parser rejects the CSS-wide keyword, although its initial value is known. The error path then discards the measurable viewport box, so the translation parse fails and the animation is dropped. A 50% translation should still move 100 units regardless of pivot.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/cssAnimation/cssTransformBox.ts
- size: function
- cause: reference-box availability coupled to origin parsing
- confidence: sure

## An invalid geometry length hides the previous valid CSS declaration
- where: packages/svg/src/cssAnimation/cssGeometry.ts:34 (geometryAttribute)
- scenario: A rectangle has `width="10"` and `style="width: 30px; width: 40"`. The later unitless declaration wins the importer's cascade and the geometry reader falls back to the 10-unit attribute. CSS ignores the invalid declaration, leaving the valid 30px width in effect.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/properties.ts, packages/svg/src/cascade/shorthands.ts
- size: function
- cause: geometry validity checked after cascade selection
- confidence: sure

## A singular transform pair discards the surrounding playable segments
- where: packages/svg/src/cssAnimation/cssTransformTrack.ts:66 (transformValuesOf)
- scenario: A transform animation runs from `scale(1)` through `50% { transform: scale(0) }` to `rotate(90deg)`. The first half can interpolate by scale, but the second half needs a matrix decomposition and encounters the singular zero scale. The importer discards the first half too. The browser still plays the scale segment, with discrete fallback for the non-decomposable pair.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: matrix decomposition failure aborts the whole track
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

<!-- done: 20 findings, files read: 10 -->
