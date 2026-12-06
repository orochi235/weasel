## Near-axis transforms distort boxes and drop shear
- where: packages/svg/src/placeBox.ts:38 (placeBox)
- scenario: An image of width 1000 and height 1 under `skewY(0.005)` takes the axis-aligned shortcut. Its height grows by about 0.087 and its shear disappears, although the affine matrix should tilt both long edges and preserve the distance between them in y. The same shortcut can discard a real scale on the narrow axis of a highly anisotropic matrix.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the fast path treats nonzero off-diagonal terms as zero but uses them to measure the box
- confidence: sure

## Hidden clip geometry still clips its target
- where: packages/svg/src/readClips.ts:36 (collectClipPaths)
- scenario: A clip definition containing a single `<rect display="none" width="10" height="10"/>` exposes the 10-by-10 rectangle of its target. SVG excludes the hidden child from the clipping region, so this clip should expose nothing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip collection lowers geometry without applying visibility or display
- confidence: sure

## Unsupported children can silently turn a union clip into a single-shape clip
- where: packages/svg/src/readClips.ts:34 (collectClipPaths)
- scenario: A clip definition contains one rectangle and a `<use href="#otherRect"/>` pointing to a disjoint rectangle. Collection counts one supported leaf and clips to it alone, without warning. SVG should expose both rectangles. The documented single-shape fallback calls for warning and dropping a clip the model cannot represent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the shape count excludes unsupported geometry before deciding whether to apply the fallback
- confidence: sure

## Malformed dash lists override valid declarations
- where: packages/svg/src/properties.ts:136 (readDashArray)
- scenario: `stroke-dasharray="4 2"` with inline `stroke-dasharray: 8,,2` gets an 8/2 dash because the split collapses adjacent commas. CSS discards the malformed inline value and keeps 4/2. The same value also incorrectly passes the parser's `@supports` test.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: token splitting erases invalid comma separators
- confidence: sure

## A malformed paint-server fallback passes the support check and overrides valid paint
- where: packages/svg/src/properties.ts:87 (readPaint)
- scenario: A rectangle has `fill="red"` and inline `fill: url(#missing) bogus`. The paint parser returns a reference with no fallback, so the property reader accepts it and the cascade overrides red, even though CSS discards the entire malformed declaration. `@supports (fill: url(#missing) bogus)` likewise evaluates true.
- evidence: read
- severity: medium
- fix: packages/svg/src/color.ts
- size: function
- cause: paint reference parsing silently discards an invalid fallback
- confidence: sure

## CSS math opacity is treated as invalid syntax
- where: packages/svg/src/properties.ts:331 (PROPERTIES)
- scenario: An element with `opacity="0.2"` and inline `opacity: calc(0.3 + 0.4)` keeps 0.2 while reporting that CSS would reject the inline value. The CSS value is valid and wins the cascade, computing to 0.7. Fill, stroke, and stop opacity have the same rejection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opacity validators equate the literal-only reader's coverage with CSS grammar
- confidence: sure

## Resetting a clip to its initial value emits an unsupported-clip warning
- where: packages/svg/src/readClips.ts:70 (clipFor)
- scenario: A group with `clip-path="url(#c)"` and inline `clip-path: initial` draws unclipped as requested, but emits a warning that `initial` is not a URL reference. The property's initial value is `none`; `unset` on this non-inherited property has the same effect and should also clear the clip silently.
- evidence: read
- severity: low
- fix:
- size: function
- cause: explicit CSS-wide resets are conflated with unreadable clip values
- confidence: sure

## Invalid inline font styles erase valid presentation styles
- where: packages/svg/src/properties.ts:320 (PROPERTIES)
- scenario: `<text font-style="italic" style="font-style: itlaic">A</text>` loses its italic styling. The declaration is installed in the cascade and then reads as undefined. CSS rejects the misspelling and keeps the presentation attribute. Validation should distinguish invalid values from valid forms such as angled oblique that the model does not carry.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: font-style has a reader but no invalid-value predicate
- confidence: sure

## Unknown dimension suffixes override valid lengths
- where: packages/svg/src/properties.ts:63 (length)
- scenario: A stroked path with `stroke-width="4"` and inline `stroke-width: 20xp` gets a 20-unit stroke after a unit warning. CSS rejects the typo and uses 4. This also affects the font and dash length readers that treat unknown suffixes as unconverted units.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the unconverted-unit fallback accepts typos as if they were genuine CSS units
- confidence: sure

## A nested tspan cannot clear an enclosing baseline shift
- where: packages/svg/src/properties.ts:252 (readBaselineShift)
- scenario: In `<text><tspan baseline-shift="super">a<tspan baseline-shift="baseline">b</tspan></tspan></text>`, the inner reset produces no run fields, so overlay retains the outer superscript on b. The parser needs an explicit reset to distinguish an authored baseline or zero from an absent declaration.
- evidence: read
- severity: medium
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: explicit reset and no override have the same run representation
- confidence: sure

## The support check accepts text baselines that layout ignores
- where: packages/svg/src/properties.ts:322 (PROPERTIES)
- scenario: `@supports (dominant-baseline: text-bottom)` evaluates true, but changing a text element from auto to text-bottom leaves its positioning unchanged. `readText` only branches for the top-like and centered values and falls through to its default otherwise.
- evidence: read
- severity: medium
- fix: packages/svg/src/readText.ts
- size: function
- cause: accepted grammar is used as the support signal for unmodeled baseline positioning
- confidence: sure

## Pretty printing changes mixed content that starts with an element
- where: packages/svg/src/prettyXml.ts:38 (prettyXml)
- scenario: `decorate.childrenOf` returns `<desc><tspan>First</tspan>second</desc>`. Pretty export adds newlines and spaces before and after the child and before the closing description tag. Its text content changes from `Firstsecond`, despite the pretty option promising to preserve content-bearing elements.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the first token is checked for character data
- confidence: sure

## Percentage gradient coordinates are tied to the definition's viewport
- where: packages/svg/src/readGradients.ts:163 (coord)
- scenario: Define a user-space gradient in a 200-unit root with `x2="100%"`, then fill rectangles both there and inside a nested SVG with width 50. SVG resolves x2 against each referencing element's current viewport, so the nested ramp should end at 50. Collection resolves the gradient once at its definition and gives both rectangles a ramp ending at 200. The same happens with omitted x2, whose default is 100%.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts, packages/svg/src/parse.ts
- size: design
- cause: per-reference lengths are resolved while building a document-wide paint table
- confidence: sure

## Interpolation metadata is lost along gradient references when an XML prefix is renamed
- where: packages/svg/src/readGradients.ts:21 (readInterpolate)
- scenario: A gradient uses `href="#base"` and its base carries `custom:interpolate="oklab"`, with custom bound to `urn:weasel-js:svg`. The base reads as OKLab, while the referencing gradient loses the setting and uses default interpolation. Renaming the namespace prefix should not change either ramp.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive attribute lookup uses a literal prefix and the namespace-aware lookup only checks the referring element
- confidence: sure

## Long gradient reference chains bypass the parser's nesting limit
- where: packages/svg/src/readGradients.ts:89 (inheritedAttr)
- scenario: A generated SVG contains several thousand sibling gradients, each linking to the next before the final template supplies the coordinates and stops. The recursive lookups walk the entire chain before the normal node walk starts, so a long enough chain throws a stack overflow. Shorter chains also repeat the suffix walk for every gradient and field.
- evidence: read
- severity: low
- fix:
- size: design
- cause: recursive uncached traversal of document-wide reference chains
- confidence: sure

## A negative raster dimension becomes a positive box under translation
- where: packages/svg/src/readImage.ts:53 (imageNodeAt)
- scenario: `<image href="photo.png" width="-40" height="20" transform="translate(10 0)"/>` has an invalid negative width. The reader forwards the negative width to placeNode, where the axis-aligned branch takes its absolute value and gives the image a visible 40-by-20 box. An invalid dimension must not become drawable because the element was moved.
- evidence: read
- severity: low
- fix:
- size: line
- cause: geometry is transformed before validating dimension signs
- confidence: sure

## The cropped-image reader flattens wrappers that have additional drawing children
- where: packages/svg/src/readImage.ts:78 (parseCroppedImage)
- scenario: An exported cropped image is edited to add a sibling rectangle inside the marked wrapper, for example as a frame overlay. The reader finds any nested viewport and any image inside it, returns one image, and the parser discards the rectangle. The documented fallback for wrappers outside the cropped-image shape is ordinary group parsing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: shape recognition checks for presence of an image instead of verifying the structure being collapsed
- confidence: sure

## A single empty clip path exposes the whole target
- where: packages/svg/src/readClips.ts:50 (collectClipPaths)
- scenario: An editor clears the only path in a clip definition, leaving `<clipPath id="c"><path d=""/></clipPath>`. The clip has no geometry and should hide its target. Lowering returns null, so the definition disappears from the lookup table and the target shows in full.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty geometry and a missing clip definition share the same representation
- confidence: sure

## Renaming a private gradient's namespace prefix makes its paint disappear
- where: packages/svg/src/readGradients.ts:43 (collectGradients)
- scenario: An XML editor changes the prefix on an exported `<wzl:conicGradient id="g">` to `p` while keeping its namespace URI. A fill referencing g loses the conic paint and takes the fallback even though the element's expanded name and id are unchanged. Mesh definitions have the same issue.
- evidence: read
- severity: low
- fix: packages/svg/src/elements.ts
- size: function
- cause: gradient collection matches qualified tag strings instead of namespace URI and local name
- confidence: sure

## Files read

packages/svg/src/pbt.fixture.ts
packages/svg/src/placeBox.ts
packages/svg/src/prettyXml.ts
packages/svg/src/properties.ts
packages/svg/src/readClips.ts
packages/svg/src/readGradients.ts
packages/svg/src/readImage.ts

<!-- done: 18 findings, files read: 7 -->
