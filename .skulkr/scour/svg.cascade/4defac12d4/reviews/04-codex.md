## Root inline rollback leaves the declaration it is meant to undo
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: An outer SVG with width="100" and style="width:200px;width:revert-layer" uses a width of 200 because the rollback is skipped while the older inline width survives. Rolling back the inline width should leave the presentation width of 100. The root viewport and width media queries both use the stale width.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: rollback treated as an invalid declaration
- confidence: sure

## Root font shorthand is missing from the initial media environment
- where: packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)
- scenario: An SVG with width="10em" and style="font:32px serif" initially selects media rules at width 160. A matching @media (max-width: 200px) rule that sets the root font size to 12px !important can then lock the settled width to 120. The root's own shorthand sets 32px, so the initial width should be 320 and the query should never match.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: root inline lookup bypasses shorthand expansion
- confidence: sure

## Invalid line heights in font shorthands still overwrite valid font declarations
- where: packages/svg/src/cascade/shorthands.ts:42 (fontLonghands)
- scenario: A text element with style="font:italic 18px serif;font:24px/-1 monospace" is drawn at 24px in monospace. A negative line height invalidates the entire second shorthand, so the italic 18px serif font should remain.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: line-height token captured without grammar validation
- confidence: sure

## Font shorthand rejects scientific notation that font-size accepts
- where: packages/svg/src/cascade/shorthands.ts:36 (fontLonghands)
- scenario: CSS generated with font:2e1px serif is rejected and leaves text at its inherited size. The equivalent font-size:2e1px computes to 20px through the existing dimension reader.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: shorthand size pattern omits exponent syntax
- confidence: sure

## A namespace-free switch drops children that the importer otherwise draws
- where: packages/svg/src/cascade/conditional.ts:41 (drawnChildren)
- scenario: Import <svg><switch><rect width="10" height="10"/></switch></svg>. The rect is discarded because its namespace is null. The same rect is accepted at the root or under a group, and it should also be selected as the switch's first drawable child.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: switch uses a stricter namespace check than the drawing walk
- confidence: sure

## A text-decoration line longhand accepts values reserved for the shorthand
- where: packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)
- scenario: Import text with style="text-decoration:underline;text-decoration-line:red". The second declaration is invalid CSS and should leave the underline in place. It is passed to the shorthand validator, which accepts red as a color, and replaces the underline with a value that sets no lines.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties/propertyText.ts
- size: function
- cause: longhand validated with shorthand grammar
- confidence: sure

## A decoration shorthand fails to reset an earlier decoration color
- where: packages/svg/src/cascade/shorthands.ts:77 (SHORTHANDS)
- scenario: Text with style="text-decoration-color:red;text-decoration:underline" reports a lost decoration color because the earlier red survives in the declaration map. The shorthand sets the line and resets the color, style, and thickness, so the earlier red should no longer affect drawing or warnings.
- evidence: read
- severity: low
- fix: packages/svg/src/properties/propertyText.ts, packages/svg/src/cascade/own.ts
- size: function
- cause: decoration shorthand and longhands do not share cascade entries
- confidence: sure

## Container-guarded keyframes can replace unconditional keyframes even when the query fails
- where: packages/svg/src/cascade/cascade.ts:134 (collectRules)
- scenario: A 100px-wide root declares container-type:size. Its sheet defines @keyframes fade with an opacity endpoint of .5, then defines fade with an endpoint of .2 inside @container (min-width: 500px). A descendant using animation:fade 1s receives the .2 endpoint even though the query is false.
- evidence: read
- severity: medium
- fix: packages/svg/src/stylesheets/stylesheet.ts, packages/svg/src/cssAnimation/cssAnimation.ts
- size: design
- cause: keyframe definitions discard enclosing container conditions
- confidence: sure

## An important layer rollback can return a normal value from the layer being rolled back
- where: packages/svg/src/cascade/cascade.ts:238 (cascadeWith)
- scenario: A rect has fill="blue" and the sheet contains @layer theme { rect { fill:red;fill:revert-layer !important } }. The important rollback restores the snapshot containing theme's red from the normal pass. With the theme layer rolled back, blue should stand.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: rollback snapshot already contains normal declarations from the current layer
- confidence: sure

## Foreign vocabulary style elements can override SVG paint
- where: packages/svg/src/cascade/cascade.ts:138 (collectRules)
- scenario: An SVG with a rect filled blue and a metadata child <m:style xmlns:m="urn:example">rect { fill:red }</m:style> imports the rect as red. The metadata namespace does not define an SVG stylesheet, yet the wildcard lookup feeds its text into the CSS cascade.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: stylesheet discovery matches local names in every namespace
- confidence: sure

## A valid absolute font size cannot supply an animation's implicit endpoint
- where: packages/svg/src/cascade/underlyingValue.ts:37 (inheritedValueOf)
- scenario: Text with font-size="12pt" and a CSS animation whose only font-size keyframe is to { font-size:32px } is drawn at a computed 16px before animation. The underlying-value reader returns 12pt, the animation's numeric reader rejects it, and no implicit 0% key is added at 16px.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: underlying font size returned in authored absolute units
- confidence: sure

## Opacity animation starts from the authored value before clamping
- where: packages/svg/src/cascade/underlyingValue.ts:63 (ownValueOf)
- scenario: A rect with opacity="150%" and a linear CSS animation with only a to { opacity:0 } keyframe is statically drawn at opacity 1. The implicit start key is read from 150% as 1.5, so halfway through the imported fade it reaches .75 instead of .5.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: animation base bypasses the static property's ratio clamp
- confidence: sure

## Files read

packages/svg/src/cascade/attributes.ts
packages/svg/src/cascade/cascade.ts
packages/svg/src/cascade/conditional.ts
packages/svg/src/cascade/dropped.ts
packages/svg/src/cascade/own.ts
packages/svg/src/cascade/rootStyle.ts
packages/svg/src/cascade/shorthands.ts
packages/svg/src/cascade/styleAt.ts
packages/svg/src/cascade/underlyingValue.ts
packages/svg/src/cascade/useInstances.ts

<!-- done: 12 findings, files read: 10 -->
