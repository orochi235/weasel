## Per-keyframe composition is emitted as a property instead of applied
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:62 (stopsOf)
- scenario: A circle with cx=20 runs a linear animation whose from and to blocks both say animation-composition: add and set cx to 0px and 10px, respectively. The importer warns about an unsupported animation-composition track and moves cx from 0 to 10 instead of 20 to 30.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: keyframe composition is treated as an animated longhand
- confidence: sure

## A replacing animation's omitted endpoint ignores the animation beneath it
- where: packages/svg/src/cssAnimation/cssAnimation.ts:65 (valuesMoved)
- scenario: On a rect with opacity .8, run two simultaneous 1s linear animations in list order. The first sets opacity to .2 at both ends and the second has only a to keyframe setting opacity to .6. The top effect should start at the lower effect's .2 and reach .4 halfway through. The importer uses .8 from the static style for the synthesized start and produces .7 halfway through. Transform animations have the same problem with their synthesized endpoints.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: synthesized neutral keyframes are bound to static values before composing the effect stack
- confidence: sure

## Invalid geometry functions override valid fallback declarations
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:33 (computed)
- scenario: A circle has cx="5" and style="cx: 20px; cx: rgb(0,0,0)". CSS discards the color function in a length slot and keeps 20px. The importer accepts anything containing an opening parenthesis, replaces the valid declaration and hands the color to the length reader, which cannot draw the intended 20px center.
- evidence: read
- severity: medium
- size: function
- cause: function syntax alone is treated as a valid computed length
- confidence: sure

## A nested SVG transform measures percentages against the outer viewport
- where: packages/svg/src/cssAnimation/cssTransformBox.ts:18 (viewBoxOf)
- scenario: In a 400 by 400 SVG, put a nested svg with width="100" height="100" and transform: translateX(50%). The nested element establishes a 100-wide SVG viewport, so the translation is 50 user units. viewportOf starts at its parent and the importer translates by 200.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/lengths.ts
- size: function
- cause: a viewport element's own reference box is looked up through the descendant length API
- confidence: sure

## Nested fill-box transforms repeatedly measure the same descendants
- where: packages/svg/src/cssAnimation/cssUserBox.ts:68 (measureChild)
- scenario: Wrap a rect in 25 ordinary nested groups, each with transform-box: fill-box and transform: rotate(1deg). Each parent box walk first invokes transformOf on its child, which launches a fresh box walk of the child's descendants. The parent walk then traverses those descendants again. This makes a small SVG take exponential work. Each recursive box walk resets ELEMENT_BUDGET, so the guard cannot cap the combined traversal.
- evidence: read
- severity: high
- fix: packages/svg/src/cssAnimation/cssTransformBox.ts, packages/svg/src/cssAnimation/cssGeometry.ts
- size: design
- cause: recursive measurement restarts the traversal and its budget
- confidence: sure

## A hidden use keeps its target's animation running
- where: packages/svg/src/cssAnimation/cssDisplayed.ts:15 (undisplayedAmong)
- scenario: Put an animated rect inside a display="none" group and reference it with the only use, which also has display="none". The unconditional reference exception admits the rect's animation even though neither the rect nor its copy is drawn. With an infinite animation the imported clip keeps looping after any visible animation finishes.
- evidence: read
- severity: medium
- size: function
- cause: reference collection ignores whether the use draws an instance
- confidence: sure

## Relative font sizes discard otherwise supported font-size animations
- where: packages/svg/src/cssAnimation/cssAnimation.ts:60 (valuesMoved)
- scenario: Text inside a group with font-size: 20px runs linear keyframes from font-size: 100% to font-size: 150%. The imported animation should grow the text from 20px to 30px. The generic SMIL number reader rejects both percentages and valuesMoved drops the track.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil/attributeValue.ts
- size: function
- cause: keyframe font sizes bypass the computed font-size reader
- confidence: sure

## Percentage transforms keep using the element's pre-animation dimensions
- where: packages/svg/src/cssAnimation/cssAnimation.ts:101 (transformMoved)
- scenario: Animate a rect from width: 10px to width: 30px while both keyframes specify transform: translateX(100%) and the rect uses transform-box: fill-box. At the midpoint its width and translation should both be 20px. The importer fixes both translation endpoints at 10px using the static box, even though it imports the width track.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssTransformBox.ts, packages/svg/src/cssAnimation/cssTransformTrack.ts
- size: design
- cause: percentage transform values are resolved before the animated reference box is known
- confidence: sure

## A group reference box silently omits its text
- where: packages/svg/src/cssAnimation/cssUserBox.ts:77 (measure)
- scenario: A group contains a 10px-wide rect at x=0 and visible text at x=100, and uses transform-box: fill-box with transform: translateX(100%). The text contributes to the SVG group's bounding box, so the translation should exceed 100px. The importer ignores text in the box walk, returns the rect's box and translates by 10px without warning.
- evidence: read
- severity: medium
- size: design
- cause: unsupported child geometry produces a partial box reported as complete
- confidence: sure

## Invalid path data replaces a valid CSS path
- where: packages/svg/src/cssAnimation/cssPathValue.ts:15 (pathDataOfCss)
- scenario: A path has style='d: path("M0 0 L20 0"); d: path("M0 0 L")'. The second declaration has an incomplete line command and CSS should keep the first. The importer accepts the second string at cascade time and hands it to the path reader, losing the 20-unit line.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssPlacementSyntax.ts
- size: function
- cause: path validation checks the CSS wrapper alone
- confidence: likely

## Files read

packages/svg/src/cssAnimation/cssAnimation.ts
packages/svg/src/cssAnimation/cssAnimationList.ts
packages/svg/src/cssAnimation/cssDisplayed.ts
packages/svg/src/cssAnimation/cssGeometry.ts
packages/svg/src/cssAnimation/cssKeyframes.ts
packages/svg/src/cssAnimation/cssKeys.ts
packages/svg/src/cssAnimation/cssPass.ts
packages/svg/src/cssAnimation/cssPathValue.ts
packages/svg/src/cssAnimation/cssPlacementSyntax.ts
packages/svg/src/cssAnimation/cssStack.ts
packages/svg/src/cssAnimation/cssTiming.ts
packages/svg/src/cssAnimation/cssTransformBox.ts
packages/svg/src/cssAnimation/cssTransformList.ts
packages/svg/src/cssAnimation/cssTransformTrack.ts
packages/svg/src/cssAnimation/cssUserBox.ts

<!-- done: 10 findings, files read: 15 -->
