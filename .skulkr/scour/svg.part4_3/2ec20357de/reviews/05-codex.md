## An empty pathLength attribute removes valid dashes
- where: packages/svg/src/statedLength.ts:10 (withStatedLength)
- scenario: A line with stroke-dasharray="6 4" and pathLength="" becomes solid because Number('') is zero. The invalid empty length should leave the pattern in user units.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: numeric coercion accepts empty attributes
- confidence: sure

## Outlined marker callbacks receive the wrong stroke opacity
- where: packages/svg/src/strokeOutlineSvg.ts:142 (kitStroke)
- scenario: Export a varying-width path with solid red paint and SvgStroke.opacity set to 0.25, with a registered marker whose path callback sizes the head based on stroke.paint.opacity. The callback sees undefined because kitStroke only converts stroke.paint. The visible outline uses 0.25 through strokePaintAsFillAttrs, so the callback sizes the marker against a different effective stroke.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dropped stroke opacity override
- confidence: sure

## A later keyframes block in a lower layer overrides the higher layer
- where: packages/svg/src/stylesheet.ts:163 (parseRuleList)
- scenario: Declare `@layer base, theme;` then define `@keyframes fade` in theme, followed by another fade in base. A rect using fade should take theme's definition. The callback drops the layer and collectRules overwrites the name with base's later definition.
- evidence: read
- severity: medium
- fix: packages/svg/src/cascade.ts
- size: design
- cause: keyframes emitted without cascade layer identity
- confidence: sure

## An escaped keyframes declaration cannot be found by its plain name
- where: packages/svg/src/stylesheet.ts:192 (unquoted)
- scenario: Exported CSS containing `@keyframes f\61 de { from { opacity: 0 } to { opacity: 1 } }` and `rect { animation: fade 1s }` should animate the rect. The map stores the spelling with the backslash while the animation looks up fade.
- evidence: read
- severity: low
- fix:
- size: line
- cause: keyframes name is never CSS-unescaped
- confidence: sure

## An escaped period in a layer name aliases a nested layer
- where: packages/svg/src/stylesheet.ts:49 (CascadeLayers.declare)
- scenario: Declare `@layer theme.parts, theme\.parts;` and put a matching rect rule in each. The latter layer should win even when its selector has lower specificity. Both layers are stored under theme.parts and their rules compete by specificity, so the former can win.
- evidence: read
- severity: low
- fix:
- size: design
- cause: unescaped segment delimiter reused as map key separator
- confidence: sure

## Comments inside a compound selector turn it into a descendant selector
- where: packages/svg/src/stylesheet.ts:94 (parseStylesheet)
- scenario: A stylesheet rule `rect/**/.selected { fill: red }` should style a rect with class selected. CSS discards the comment without introducing a whitespace token. The prepass replaces it with a space, so the importer instead tries to match an element of class selected inside a rect.
- evidence: read
- severity: low
- fix: packages/svg/src/cssScan.ts
- size: function
- cause: comment stripping inserts selector combinators
- confidence: sure

## Malformed animation transform lists are accepted as valid transforms
- where: packages/svg/src/smilValues.ts:52 (numberList)
- scenario: A generated SVG with `<animateTransform attributeName="transform" type="translate" values="0,0;20,,10" dur="1s"/>` imports as an animation to (20, 10). The empty component makes the second SVG transform value invalid. Splitting on a run of commas and whitespace erases the error.
- evidence: read
- severity: low
- fix:
- size: function
- cause: list splitting collapses repeated separators
- confidence: sure

## An escaped nth-child of keyword drops the selector argument's specificity
- where: packages/svg/src/specificity.ts:89 (specificityFor)
- scenario: In a selector such as `rect:nth-child(1 \6f f #target)` the escaped identifier is the CSS keyword of. When the selector matches, it should beat an ordinary class rule. The literal-space-of regex misses the escaped keyword and scores only the type and pseudo-class, so a later `rect.selected` wins.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nth-child parsing tests raw keyword spelling
- confidence: likely

## Files read

packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/statedLength.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts

<!-- done: 8 findings, files read: 7 -->
