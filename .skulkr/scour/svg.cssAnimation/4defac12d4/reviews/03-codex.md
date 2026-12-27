## Synthesized endpoints of a replacing animation ignore the active lower animation
- where: packages/svg/src/cssAnimation/cssAnimation.ts:48 (valuesMoved)
- scenario: A rectangle has base opacity 1, a first animation holding opacity at .2, and a later replacing animation with only a 50% opacity keyframe at .8. The later animation interpolates from and back to 1. Its neutral endpoints should read the lower animation's .2 from the effect stack.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts
- size: design
- cause: underlying value captured from static style
- confidence: sure

## Detached SVG roots can receive duplicate generated animation target IDs
- where: packages/svg/src/cssAnimation/cssAnimation.ts:145 (readCssAnimations)
- scenario: A detached SVG subtree contains a rectangle with id="css-1" and an idless animated rectangle. The document query cannot see either element, so the importer assigns css-1 again and the clip target cannot distinguish them. Collision detection must include the imported subtree.
- evidence: read
- severity: medium
- size: function
- cause: collision search excludes detached subtree
- confidence: sure

## Explicitly inherited geometry loses the parent's value
- where: packages/svg/src/cssAnimation/cssGeometry.ts:29 (geometryAttribute)
- scenario: In a sized SVG, a group has style="width:80px" and its rectangle has style="width:inherit" and an explicit height. The CSS width of the rectangle should be 80px. geometryAttribute returns null for inherit and the shape reader receives no width.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/underlyingValue.ts
- size: function
- cause: all CSS-wide geometry values treated as absent
- confidence: sure

## Scientific notation is rejected in animation durations and delays
- where: packages/svg/src/cssAnimation/cssTiming.ts:43 (cssTime)
- scenario: A generated stylesheet uses animation: 1e-1s pulse. CSS parses a 100ms duration. cssTime rejects the token, which leaves the shorthand invalid and drops the animation.
- evidence: read
- severity: low
- size: line
- cause: time pattern omits exponents
- confidence: sure

## Signed and scientific iteration counts invalidate otherwise valid animations
- where: packages/svg/src/cssAnimation/cssTiming.ts:190 (iterationCount)
- scenario: An SVG declares animation: pulse 1s +2. CSS reads a two-pass animation. The importer rejects +2 and discards the declaration. The same happens for counts such as 2e0.
- evidence: read
- severity: low
- size: line
- cause: count parser accepts only unsigned decimal spelling
- confidence: sure

## Important declarations fail to suppress a CSS animation on the same property
- where: packages/svg/src/cssAnimation/cssAnimation.ts:124 (movedBy)
- scenario: A rectangle has opacity: .4 !important and a running fade animation whose 0% opacity is 0. The import creates and plays an opacity track, making the rectangle transparent at the start. CSS keeps .4 because an important declaration outranks the animation origin.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts
- size: design
- cause: animation import ignores the winning declaration's importance
- confidence: sure

## Cropping a run retimes its step and linear easing breakpoints
- where: packages/svg/src/cssAnimation/cssKeys.ts:53 (windowed), packages/svg/src/cssAnimation/cssKeys.ts:80 (laidOut)
- scenario: A linear opacity ramp driven by steps(4, end) has duration 1s and delay -100ms. The first visible step belongs at 150ms. windowed retains steps(4, end) over the remaining 900ms and moves the first jump to 225ms. A fractional iteration similarly changes or discards interior breakpoints at the cut. The cut helpers handle cubic Béziers and cannot preserve the phase of these other easing functions.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/smilLayout.ts
- size: design
- cause: clipping only slices Bézier curves
- confidence: sure

## Step-start animations show the uneased keyframe at exact active boundaries
- where: packages/svg/src/cssAnimation/cssKeys.ts:20 (passKeys)
- scenario: With from { opacity: 0 } to { opacity: 1 } and animation: fade 1s step-start forwards, sampling at the instant the animation starts returns the raw key value 0 via sampleTrack's exact-hit branch. CSS jumps to 1 at that instant. A paused animation with the same settings stands at 0 indefinitely because valueAtZero picks the raw key too.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts
- size: design
- cause: key values serve both active and before-phase boundary samples
- confidence: sure

## Group fill-box transforms use the bounds of rotated child rectangles in place of the child geometry
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:72 (userBoxOf)
- scenario: A group with transform-box: fill-box contains a circle of radius 10 rotated 45 degrees around its own center. The geometry still has a width of 20. Transforming its enclosing square gives the group a width of about 28.3, so translateX(100%) on the group moves it too far.
- evidence: read
- severity: medium
- size: design
- cause: transforms are applied after projecting each child to an axis-aligned box
- confidence: sure

## Stroke-box translation includes fictitious stroke beyond butt caps
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:61 (userBoxOf)
- scenario: A horizontal line runs from x=0 to x=100 with a 20-unit stroke and default butt caps. With transform-box: stroke-box, translateX(100%) should move it 100 units. The importer expands both x ends by 10 and translates it 120 units.
- evidence: read
- severity: medium
- size: design
- cause: uniform expansion ignores cap and join geometry
- confidence: sure

## CSS origin values cannot inherit from the parent
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:112 (transformOriginOf)
- scenario: A group sets transform-origin: 50% 50% and its rectangle sets transform-origin: inherit and transform: rotate(90deg). CSS uses the inherited origin. The importer sees the literal inherit as an invalid component and rotates about 0 0.
- evidence: read
- severity: medium
- size: function
- cause: raw cascaded keyword used as computed position
- confidence: sure

## CSS translations accept nonzero unitless lengths
- where: packages/svg/src/cssAnimation/cssTransformList.ts:31 (lengthOf)
- scenario: A rectangle uses style="transform:translateX(10px); transform:translateX(20)". CSS rejects the second declaration and keeps the 10px translation. The importer accepts the unitless 20 and uses it. SVG transform attributes still need to accept bare numbers.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/cascade.ts, packages/svg/src/cascade/shorthands.ts
- size: design
- cause: CSS and SVG attribute length grammars treated as interchangeable
- confidence: sure

## Trimming a path morph starts or ends at the wrong path
- where: packages/svg/src/cssAnimation/cssAnimation.ts:71 (valuesMoved)
- scenario: A 1s linear d animation morphs M0 0 L10 0 to M0 0 L30 0 with delay -500ms. The SVG binder can interpolate the two matching paths, but the import marks every path segment as non-interpolating during layout. The key at time zero is the 10-unit path and the clip then morphs from it to 30 over 500ms. The correct initial path is 20 units long.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts, packages/svg/src/smil/smilPathData.ts
- size: function
- cause: trimmed values use a hold despite the binder's path interpolation
- confidence: sure

## Keyframes lose valid CSS-wide values on animated properties
- where: packages/svg/src/cssAnimation/cssAnimation.ts:49 (valuesMoved)
- scenario: A rectangle fades from opacity: 0 to opacity: initial. The latter computes to 1 in CSS. stopsOf accepts both declarations but valuesMoved tries to parse initial as a number, rejects it and drops the entire opacity track.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade/underlyingValue.ts
- size: design
- cause: accepted keyframe declarations bypass computed-value resolution
- confidence: sure

## A keyframe easing list falls back to the animation default
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:47 (stopsOf)
- scenario: A fade uses animation-timing-function: ease and its from block declares animation-timing-function: linear, ease-in. CSS uses the first timing function on the keyframe interval, so the fade is linear. Longhand validation accepts the list, but stopsOf passes the whole list to the parser for a single easing and substitutes the animation's ease.
- evidence: read
- severity: low
- size: line
- cause: a list-valued declaration is read as one easing
- confidence: sure

## CSS path data is passed through with its string escapes still in place
- where: packages/svg/src/cssAnimation/cssGeometry.ts:23 (pathDataOfCss)
- scenario: A generated stylesheet contains d: path("\4d 0 0 L20 0"). The CSS string denotes M0 0 L20 0. The importer captures the literal backslash escape, so the path reader does not see the opening move command.
- evidence: read
- severity: low
- size: function
- cause: raw substring used in place of the CSS string token's decoded value
- confidence: sure

## The outermost SVG defaults to a corner transform origin
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:112 (transformOriginOf)
- scenario: The root of a 100 by 100 SVG sets transform: rotate(90deg) with no transform-origin. The root SVG's initial origin is 50% 50%, and its contents should rotate about (50,50). The importer uses (0,0), shifting the result.
- evidence: read
- severity: medium
- size: function
- cause: descendant SVG default used on the outermost viewport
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

<!-- done: 17 findings, files read: 10 -->
