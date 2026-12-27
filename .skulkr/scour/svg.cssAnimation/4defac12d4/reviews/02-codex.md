## Numeric time and iteration parsers reject valid CSS number spellings
- where: packages/svg/src/cssAnimation/cssTiming.ts:43 (cssTime)
- scenario: `animation: pulse 1e0s linear` is discarded, and `animation-iteration-count: +2` or `2e0` is rejected and leaves the default single pass. These CSS numeric tokens specify one second and two iterations.
- evidence: read
- severity: low
- fix:
- size: function
- cause: duration and iteration count use incomplete numeric grammars
- confidence: sure

## A cut path morph holds the preceding path
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate `d` between `path("M0 0L10 0L0 10Z")` and `path("M0 0L20 0L0 20Z")` with `animation: morph 1s linear 0.5 forwards`. Cutting the pass at 500 ms copies the starting path into the final key. The horizontal and vertical legs should both reach 15 units and stay there.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: timing cuts treat all path values as discrete
- confidence: sure

## Missing base path values leave sparse path animations without endpoints
- where: packages/svg/src/cssAnimation/cssAnimation.ts:48 (valuesMoved)
- scenario: A path with no base `d` and only a `50%` keyframe for `d` gets a single emitted key. It should start and end at the underlying empty path, including when the animation fills on either side of its active interval.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/underlyingValue.ts
- size: function
- cause: the initial path value is absent from underlying value resolution
- confidence: sure

## Display animations hide halfway through a linear hide transition
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: Animate `display` from `inline` to `none` with linear easing and forwards fill. The importer sends a continuous 1-to-0 ramp, and the display binding hides the element as soon as it falls below 0.5. CSS keeps the element visible throughout the active interval and switches to `none` at its end.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts
- size: function
- cause: binary display values are treated as ordinary numeric endpoints
- confidence: sure

## Fractional runs turn piecewise linear easing into a straight ramp
- where: packages/svg/src/cssAnimation/cssKeys.ts:79 (laidOut)
- scenario: Animate opacity from 0 to 1 with `animation: pulse 1s linear(0, 0 50%, 1) 0.75 forwards`. The final value at 750 ms is sampled at 0.5, but the replacement key has no easing, so at 250 ms the import shows about 0.167. CSS still shows 0 there.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: cutting a segment handles Béziers and simple holds but discards piecewise linear breakpoints
- confidence: sure

## Negative delay restarts non-Bézier easing on a shortened segment
- where: packages/svg/src/cssAnimation/cssKeys.ts:53 (windowed)
- scenario: Animate opacity from 0 to 1 with `animation: pulse 1s steps(4) -200ms forwards`. The first CSS jump occurs 50 ms into playback. The import retains the whole four-step easing between the new time-zero key and the 800 ms end, placing the first jump at 200 ms.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: function
- cause: the leading trim preserves full step or piecewise linear easing where only a suffix should remain
- confidence: sure

## A delayed infinite transform loses its static CSS transform during the delay
- where: packages/svg/src/cssAnimation/cssGeometry.ts:44 (transformOf)
- scenario: Give a rect `transform: translateX(40px); animation: spin 1s 500ms infinite`. Its imported base pose is drawn without the 40 px shift, and the endless track is windowed out before 500 ms. CSS shows the static shift throughout the delay.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/smil/animations.ts
- size: function
- cause: the animated element keeps only its attribute transform and the delayed loop emits no base pose
- confidence: sure

## An invalid transform declaration erases a valid keyframe
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:41 (stopsOf)
- scenario: In `to { transform: rotate(90deg); transform: rotate(bogus) }`, the invalid transform survives the declaration filter and displaces the valid rotation. `transformMoved` then rejects the whole track. CSS ignores the malformed declaration and animates to 90 degrees.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts, packages/svg/src/cssAnimation/cssTransformList.ts
- size: function
- cause: the cascade check does not validate transform syntax before the keyframe chooses its winner
- confidence: sure

## CSS translations accept nonzero unitless lengths
- where: packages/svg/src/cssAnimation/cssTransformList.ts:31 (lengthOf)
- scenario: A rect with the SVG attribute `transform="translate(5)"` and CSS `transform: translateX(20)` is moved 20 user units by the importer. CSS rejects the unitless nonzero length and keeps the presentation transform, which moves it 5 units. The same invalid syntax is accepted in keyframes.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts
- size: function
- cause: the CSS and presentation-attribute translation grammars share the unitless length allowance
- confidence: sure

## Valid percentage scales are dropped
- where: packages/svg/src/cssAnimation/cssTransformList.ts:52 (functionOf)
- scenario: Animate a rect from `scale(100%)` to `scale(150%)`. The parser expects plain numbers and rejects the track. The CSS scale equivalents are 1 and 1.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale arguments implement only the number alternative
- confidence: sure

## Root SVG transforms cannot resolve a percentage origin
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:82 (viewBoxOf)
- scenario: Give the document root a `viewBox="0 0 100 50"`, `transform-origin: 50% 50%`, and a static or animated rotation. The helper starts its lookup at the root's parent, so it finds no viewport and the importer rotates around (0,0). The root's own reference box puts the origin at (50,25).
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: the reference-box lookup uses the containing viewport helper even on the outermost viewport
- confidence: sure

## A rotated child inflates its group's fill reference box
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:71 (userBoxOf)
- scenario: Put a circle of radius 10 at the origin under `<g>` and rotate the circle 45 degrees. Give the group `transform-box: fill-box; transform: translateX(100%)`. The translated group moves about 28.28 units because the corners of the circle's old bounding square are rotated. The circle's actual geometry still spans 20 units, so the group should translate 20.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: container bounds transform precomputed rectangles instead of the geometry
- confidence: sure

## Stroke reference boxes extend butt caps past their endpoints
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:61 (userBoxOf)
- scenario: A horizontal line from x=0 to x=100 has a 20-unit stroke with the default butt caps. With `transform-box: stroke-box; transform: translateX(100%)`, the importer moves it 120 units because it pads both horizontal ends. The stroke is 100 units wide and the translation should be 100.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uniform padding approximates the stroke outline without cap or join geometry
- confidence: sure

## A transform origin's initial keyword turns about the wrong point
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:112 (transformOriginOf)
- scenario: On a rect whose fill box starts at (40,30), set `transform-box: fill-box; transform-origin: initial; transform: scale(2)`. The importer warns and falls back to world (0,0). The initial SVG graphics origin is 0 0 in the selected reference box, so the rect should scale about (40,30).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: origin resolution parses the CSS-wide keyword as an origin component
- confidence: sure

## Escapes in CSS path strings are copied into SVG path data
- where: packages/svg/src/cssAnimation/cssGeometry.ts:23 (pathDataOfCss)
- scenario: Use `d: path("M0 0\20 L10 0 L0 10 Z")` on a path or in its keyframes. CSS decodes the hexadecimal escape and its terminating space into a path-data separator. The importer sends a literal backslash sequence to the SVG path reader and loses or corrupts the shape.
- evidence: read
- severity: low
- fix:
- size: function
- cause: regular-expression capture bypasses CSS string decoding
- confidence: sure

## Paused step animations freeze on the wrong side of their initial jump
- where: packages/svg/src/cssAnimation/cssKeys.ts:41 (valueAt)
- scenario: Animate opacity from 0 to 1 with `animation: pulse 1s step-start paused forwards`. At time zero the animation is in its active interval, where step-start already gives opacity 1. The pause path asks for the value at the exact first key and freezes the raw opacity 0 for the entire clip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact key lookup bypasses the outgoing easing's jump in the active interval
- confidence: sure

## A late, effectively finished repeated run can allocate keys for every elapsed pass
- where: packages/svg/src/cssAnimation/cssKeys.ts:113 (repeatsOf)
- scenario: A generated animation with a 1 ms duration, 1,000,000 iterations and a -1,000 s delay with forwards fill is already over on import. Because the repeat optimization requires its loop to extend past time zero, the importer allocates about two million keys and then trims them to the final value. Only the terminal sample is needed. The same problem occurs when time zero leaves only the last pass to play.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a loop wholly before time zero disables compression without skipping elapsed passes
- confidence: sure

## CSS animations override important property declarations
- where: packages/svg/src/cssAnimation/cssAnimation.ts:120 (movedBy)
- scenario: Give a rect `opacity: 0.8 !important; animation: fade 1s linear both`, with `fade` moving both opacity and transform. The importer emits and plays the opacity ramp along with the transform. In CSS the important opacity stays at 0.8 while the transform animates.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts
- size: design
- cause: the reader checks the underlying value but has no access to its winning cascade importance
- confidence: sure

## A non-filling stroke-color animation leaves a stroke on an unpainted shape
- where: packages/svg/src/cssAnimation/cssStack.ts:107 (aloneTracks)
- scenario: Animate a rect with `stroke="none"` from a red stroke to a blue one with `animation-fill-mode: none`. The base stroke cannot be represented by the color reader, so the sampled track ends on blue without a rest key and commits that value. CSS removes the stroke when the animation ends.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/binder/smilPaints.ts
- size: design
- cause: an unrepresentable base paint is treated as permission to retain the final color
- confidence: sure

## Minified SVG transform attributes disappear from CSS transform animation endpoints
- where: packages/svg/src/cssAnimation/cssTransformList.ts:81 (transformListOf)
- scenario: A path has the minified SVG transform attribute `translate(10-5)` and a CSS animation with only a `to` transform. The regular SVG reader accepts 10 and -5, but the SVG branch of the CSS reader treats the text as a single argument and substitutes identity for the base. The animation should start at translation (10,-5).
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the SVG transform branch splits on whitespace and commas instead of using the SVG number tokenizer
- confidence: sure

## Minting a CSS animation target changes matching for subsequent siblings
- where: packages/svg/src/cssAnimation/cssAnimation.ts:145 (readCssAnimations)
- scenario: A stylesheet uses `.spin { animation: turn 1s }` and `.spin[id] + rect { animation: fade 1s }`. The first child is an ID-less rect of class `spin` and the second is a plain rect. The importer adds `id="css-1"` to the first child before computing the second child's animation, so the second child fades if its cascade has not already been cached. Its source selector does not match and it should remain static.
- evidence: read
- severity: low
- fix: packages/svg/src/cascade/cascade.ts
- size: design
- cause: generated target IDs mutate the selector input during traversal
- confidence: sure

## The keyframe selector parser drops negative zero
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:26 (offsetsOf)
- scenario: A generated stylesheet emits `-0%, 50% { opacity: .2 }`. CSS accepts negative zero as offset zero. The importer rejects both selectors because the percentage grammar permits the plus sign only, and the two intended stops disappear.
- evidence: read
- severity: low
- fix:
- size: line
- cause: signed percentages are rejected lexically before checking their numeric range
- confidence: sure

## Mixed CSS and SMIL transform tracks lose the CSS transform
- where: packages/svg/src/cssAnimation/cssAnimation.ts:152 (readCssAnimations)
- scenario: A rect runs a one-second CSS transform animation while its `animateTransform` is delayed two seconds. Both clips target the rect, but the binder finds the SMIL stack and computes its transform solely from the SMIL stack entries. It never reads the CSS transform target, so the rect fails to move during the first second.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/animations.ts, packages/svg/src/binder/smilTransforms.ts
- size: design
- cause: the whole-transform CSS target is emitted independently of the order used to compose SMIL transforms
- confidence: sure

## Animations inside an undisplayed subtree can make the visible clip endless
- where: packages/svg/src/cssAnimation/cssAnimation.ts:140 (readCssAnimations)
- scenario: Put a rect with an infinite opacity animation inside a group with `display: none`, next to a visible rect with a finite fade. CSS does not run the hidden descendant's animation. The importer still emits its infinite track even though the read walk drops the group, which makes the overall clip endless and leaves a target with no drawable node.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/animations.ts
- size: design
- cause: animation collection visits every descendant independently of the drawing walk
- confidence: sure

## Transform reference boxes omit geometry drawn by use elements
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:67 (userBoxOf)
- scenario: A group contains only a `<use>` of a 20-unit-wide rect. The group has `transform-box: fill-box; transform: translateX(100%)`. The group renders the rect, but its box lookup ignores the use element and fails, so the translation is dropped. Its drawn geometry supplies a 20-unit reference width.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/useInstances.ts
- size: function
- cause: the box walk skips use instances while the drawing walk expands them
- confidence: sure

## An invalid CSS geometry value can erase an otherwise valid SVG shape
- where: packages/svg/src/cssAnimation/cssGeometry.ts:34 (geometryAttribute)
- scenario: A rect has `width="20" height="10"` and `style="width: garbage"`. The geometry reader returns the CSS text, and the length resolver falls back to zero, so the rect is omitted. CSS rejects that declaration and the 20-unit presentation width remains in force.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/shorthands.ts
- size: function
- cause: geometry overrides are selected before validating their CSS grammar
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
<!-- done: 26 findings, files read: 10 -->
