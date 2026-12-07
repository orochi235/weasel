## Equivalent one- and two-entry dash patterns force discrete animation
- where: packages/svg/src/smilValues.ts:72 (smilValue)
- scenario: An animation from stroke-dasharray="4" to "8 8" should animate the repeated pattern from [4, 4] to [8, 8]. The static reader already repeats odd lists as SVG specifies, but the animation reader leaves [4] in its raw shape. Both SMIL and CSS animation then see unequal shapes and step between the patterns.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: animation reader omits odd-list repetition
- confidence: sure

## A large paced point animation can abort SVG import
- where: packages/svg/src/smilValues.ts:108 (distance)
- scenario: A generated polyline with 100,000 vertices and two 200,000-coordinate point lists under calcMode="paced" spreads all coordinate deltas into Math.hypot. This exceeds common JavaScript engines' call argument limits, so importing the animation throws instead of producing a track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded spread into function arguments
- confidence: sure

## Escaped pseudo-class names change selector specificity
- where: packages/svg/src/specificity.ts:71 (specificity)
- scenario: A selector written as :w\68 ere(.shape) is the same as :where(.shape) and should have zero specificity. The scanner consumes the hex escape but compares the raw spelling, then counts an ordinary pseudo-class. It can beat a preceding rect rule on a matching element.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pseudo-class names compared before decoding escapes
- confidence: sure

## Outlined strokes lose their trim on SVG reopen
- where: packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs)
- scenario: Save a stroke with per-vertex widths and trim from 25% to 75%. The generated outline draws the trimmed span, but the original path remains whole and its private attributes omit the trim. Reopening discards the outline and restores a stroke along the full path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: trim omitted from outline round-trip metadata
- confidence: sure

## A non-finite dash regains a visible shaft on SVG reopen
- where: packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs)
- scenario: Save a painted path with dash [4, NaN] and an arrow at its end. The kit hides the shaft and the exporter uses an outline to keep the arrow. The saved source path encodes the dash as "4 0" because trimNumber converts NaN to zero. The reader restores its positive width and reads an ordinary finite pattern, so reopening paints the shaft as well.
- evidence: read
- severity: medium
- fix: packages/svg/src/strokeAttrs.ts
- size: function
- cause: non-finite dash sentinel lost to numeric formatting
- confidence: sure

## A screen-pixel outlined stroke scales in SVG viewers
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: Export a rectangle with an inner stroke of width {px: 4}, then display the SVG at twice its viewBox size. The visible outline is a fill baked using strokeToPath's default scale of 1, so it renders eight pixels wide. The non-scaling vector effect is attached only to the source path's zero-width stroke.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: screen length resolved into world-space fill geometry
- confidence: sure

## Escaped semicolons and braces truncate stylesheet selectors
- where: packages/svg/src/stylesheet.ts:126 (parseRuleList)
- scenario: The valid selector .status\;ready targets class "status;ready". The scanner treats the escaped semicolon as a statement terminator, so the rule is never matched. An escaped opening brace in a class name similarly starts a spurious rule body.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rule prelude scanner ignores CSS escapes
- confidence: sure

## Stylesheet wrapper stripping changes quoted attribute selectors
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: A style rule matching rect[data-label="A-->B"] cannot match a rectangle with that label. Wrapper cleanup replaces the literal "-->" inside the quoted selector with a space before lexical scanning. The same cleanup also changes quoted declaration values.
- evidence: read
- severity: low
- fix:
- size: function
- cause: global wrapper substitution ignores strings
- confidence: sure

## A supported CSS-wide reset fails its supports query
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: With a red fill inherited from a group, fill: initial resets a child's fill to black. A stylesheet rule guarded by @supports (fill: initial) is dropped, though the parser honors that exact declaration in the same context. The property support helper delegates to readProperty, which returns undefined for initial before invoking a reader.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties.ts
- size: function
- cause: support check bypasses CSS-wide cascade handling
- confidence: sure

## Private gradients depend on the XML prefix spelling
- where: packages/svg/src/svgTag.ts:13 (tagOf)
- scenario: Change the prefix of a saved <wzl:conicGradient> to <custom:conicGradient> and bind custom to the same urn:weasel-js:svg namespace. Its expanded XML name is unchanged, but the gradient collector drops it because dispatch emits custom:conicgradient. An element using wzl bound to a different URI can conversely be mistaken for a private gradient.
- evidence: read
- severity: medium
- fix: packages/svg/src/readGradients.ts
- size: function
- cause: private SVG dispatch uses lexical prefix as namespace identity
- confidence: sure

## An outlined shaft repaints its custom marker in the shaft color
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: Give a black variable-width stroke a registered arrow with a red solid fill. The native marker writer preserves the red fill, but outline export unions the arrow and shaft silhouettes and fills the result black. A marker with its own outline paint loses that paint by the same route.
- evidence: read
- severity: medium
- fix: packages/stroke/src/strokeToPath.ts, packages/svg/src/serialize.ts
- size: design
- cause: one paint applied to unioned shaft and marker geometry
- confidence: sure

## Dash animations reject lengths the static stroke reader supports
- where: packages/svg/src/smilValues.ts:72 (smilValue)
- scenario: A path can use stroke-dasharray="1em 2em" and stroke-dashoffset="0.5em" as ordinary declarations. Animating those same lengths with SMIL or CSS drops the tracks because the animation reader only understands raw numbers and px for these properties.
- evidence: read
- severity: medium
- fix: packages/svg/src/attributeValue.ts, packages/svg/src/propertyLengths.ts
- size: function
- cause: animation lengths bypass the stroke property readers
- confidence: sure

## Escaped layer identifiers make their entire blocks disappear
- where: packages/svg/src/stylesheet.ts:105 (layerNames)
- scenario: A stylesheet may write @layer th\65 me { rect { fill: red } } to declare layer theme. The name regex rejects the valid escape, so the parser never visits the rule or registers its layer. Escaped and plain spellings should open the same layer.
- evidence: read
- severity: low
- fix:
- size: function
- cause: layer name validation operates on raw identifier spelling
- confidence: sure

## The document test helper returns insertion order after a tree reorder
- where: packages/svg/src/testing/documentScene.ts:51 (contentOf)
- scenario: Create sibling nodes A and B, then move B ahead of A. The children list now visits B before A, but contentOf still returns A before B from the node Map. A test using the helper to check reopened tree order can compare insertion order instead.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node storage iteration substituted for tree traversal
- confidence: sure

## A missing vertex width shifts later widths to earlier anchors
- where: packages/svg/src/strokeOutlineSvg.ts:80 (outlinedStrokeAttrs)
- scenario: Export a three-anchor path with vertexWidths [2, , 8] and a fallback width of 4. The renderer uses widths 2, 4, 8, but Array.map skips the hole, writing "2  8". The reader splits on runs of whitespace and restores [2, 8], giving reopened widths 2, 8, 4.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sparse entries serialized without an unset token
- confidence: sure

## An animated dash pattern loses its base phase on export
- where: packages/svg/src/strokeAttrs.ts:123 (dashAttrs)
- scenario: Export a path whose stroke has dashOffset 3 and no base dash array, with an animation supplying stroke-dasharray. The offset must apply once a key supplies a pattern, but export drops the stroke-dashoffset attribute because the static dash is absent. Both CSS and SMIL output then start the animated pattern at phase zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash offset emission gated on a static pattern
- confidence: sure

## Uppercase NONE displays a node in imported animations
- where: packages/svg/src/smilValues.ts:78 (smilValue)
- scenario: A CSS keyframe or SMIL set with display="NONE" should hide the element, as the static property reader does. The animation reader compares only the lowercase literal and produces 1, the visible value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive comparison of a CSS keyword
- confidence: sure

## Files read
packages/svg/src/smilValues.ts
packages/svg/src/specificity.ts
packages/svg/src/strokeAttrs.ts
packages/svg/src/strokeOutlineSvg.ts
packages/svg/src/styleAt.ts
packages/svg/src/stylesheet.ts
packages/svg/src/supports.ts
packages/svg/src/svgTag.ts
packages/svg/src/testing/documentScene.ts

<!-- done: 17 findings, files read: 9 -->
