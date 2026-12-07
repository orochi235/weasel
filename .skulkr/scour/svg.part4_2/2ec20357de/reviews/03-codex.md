## Paced animation of a large point list can abort SVG import
- where: packages/svg/src/smilValues.ts:108 (distance)
- scenario: Import a paced polygon morph with multiple equal-sized point lists containing hundreds of thousands of coordinate components. Parsing spaced coordinates builds the arrays successfully, then distance passes each component as a separate argument to Math.hypot and exceeds the JavaScript engine's argument limit. A paced morph should produce its key timings.
- evidence: read
- severity: low
- size: function
- cause: unbounded argument spread
- confidence: sure

## Escaped pseudo-class names get the wrong cascade weight
- where: packages/svg/src/specificity.ts:71 (specificity)
- scenario: A selector written `:\77 here(#x)` matches like `:where(#x)`, but its escaped name misses the zero-specificity branch. If it follows `.accent` on an element matching both rules, it ties and wins instead of losing to the class.
- evidence: read
- severity: low
- size: function
- cause: raw identifier used for pseudo-class dispatch
- confidence: sure

## A dashed stroke's phase is dropped when only the dash array is animated
- where: packages/svg/src/strokeAttrs.ts:122 (dashAttrs)
- scenario: Export a stroke with dashOffset 3 and no static dash pattern, then animate only stroke-dasharray. The emitted SVG omits stroke-dashoffset entirely, so the dashes appear at phase 0 as soon as the animation supplies a pattern. The offset is an independent SVG property and should still be 3.
- evidence: read
- severity: medium
- size: line
- cause: dash array gates offset serialization
- confidence: sure

## Outlined strokes lose trim on SVG round trip
- where: packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs)
- scenario: Export an outer-aligned closed path with `trim: { end: 0.25 }`, then reopen the SVG. The visible outline was trimmed, but the reader discards it and reconstructs the stroke from private attributes that contain no trim. The reopened stroke goes all the way around the path.
- evidence: read
- severity: medium
- size: function
- cause: trim missing from outline metadata
- confidence: sure

## Outlining a stroke replaces explicitly painted marker heads with the shaft paint
- where: packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)
- scenario: Give a blue variable-width path a registered marker with a red fill. Native marker export can write the red fill, but outlined export hides the native marker and fills the union of shaft and marker with blue. With a stroke paint of none, an explicitly painted head can disappear altogether.
- evidence: read
- severity: medium
- fix: packages/svg/src/serialize.ts, packages/stroke/src/strokeToPath.ts
- size: design
- cause: marker geometry merged into a single shaft paint shape
- confidence: sure

## Outlined marker geometry receives a stroke with its paint stripped
- where: packages/svg/src/strokeOutlineSvg.ts:97 (kitStroke)
- scenario: Register a marker whose path callback selects its geometry using `ctx.stroke.paint` and attach it to a painted path with vertex widths. The outline calls the callback with a geometry-only stroke. It can draw the wrong head or throw when accessing the paint that was present on the original stroke.
- evidence: read
- severity: low
- size: function
- cause: paint omitted from marker callback context
- confidence: sure

## A quoted selector value containing an HTML comment marker is changed
- where: packages/svg/src/stylesheet.ts:92 (parseStylesheet)
- scenario: Use `[data-label="-->"] { fill:red }` on a rect with `data-label="-->"`. Global replacement turns the quoted selector value into a space, so the rule misses the rect.
- evidence: read
- severity: low
- size: function
- cause: wrapper stripping ignores token boundaries
- confidence: sure

## An escaped semicolon in a class selector splits the stylesheet rule
- where: packages/svg/src/stylesheet.ts:127 (parseRuleList)
- scenario: Use `.a\;b { fill:red }` to style a rect with class `a;b`. The rule scanner consumes the semicolon as a statement delimiter and parses only the suffix `b` as the selector. The rect keeps its old fill.
- evidence: read
- severity: low
- size: function
- cause: rule scanner ignores CSS escapes
- confidence: sure

## Valid double-hyphen layer names drop the rules in the layer
- where: packages/svg/src/stylesheet.ts:102 (layerNames)
- scenario: Import an SVG containing `@layer --theme { rect { fill:red } }`. CSS accepts the identifier `--theme`, but the layer name regex rejects it and the parser skips the whole block. Escaped layer identifiers are rejected by the same validator.
- evidence: read
- severity: low
- size: function
- cause: layer regex accepts only a subset of CSS identifiers
- confidence: sure

## Supports queries reject inherited paint resets that the cascade honors
- where: packages/svg/src/supports.ts:27 (evaluateSupports)
- scenario: `@supports (fill: initial) { rect { fill:red } }` is skipped because the declaration support check rejects CSS-wide keywords other than inherit. Applying `fill:initial` in the parser's regular cascade resets an inherited fill to its initial value, so this query should hold under the package's declared support semantics.
- evidence: read
- severity: medium
- fix: packages/svg/src/properties.ts
- size: function
- cause: support check uses property reader before cascade semantics
- confidence: sure

## Private gradient lookup depends on the XML prefix
- where: packages/svg/src/svgTag.ts:13 (tagOf)
- scenario: Rename a serialized conic gradient's `wzl` prefix to `ext` while keeping the binding to `urn:weasel-js:svg`. The gradient collector no longer recognizes the definition because the dispatch name changes to `ext:conicgradient`. Binding `wzl` to an unrelated URI has the reverse problem and still dispatches it as a Weasel gradient.
- evidence: read
- severity: low
- fix: packages/svg/src/readGradients.ts
- size: function
- cause: dispatch keys use the spelling of the prefix
- confidence: sure

## Animation drops em-valued stroke widths that static SVG import supports
- where: packages/svg/src/smilValues.ts:19 (smilKind)
- scenario: On a path with a 20px font size, animate stroke-width with `values="0.1em;0.3em"`. The static stroke reader understands em widths, but animation routes the property to the bare number reader and drops the track. The keys should be widths 2 and 6.
- evidence: read
- severity: medium
- fix: packages/svg/src/attributeValue.ts
- size: function
- cause: animated presentation lengths bypass their unit-aware reader
- confidence: sure

## Uppercase NONE drops a dash animation
- where: packages/svg/src/smilValues.ts:72 (smilValue)
- scenario: Import CSS keyframes that use `stroke-dasharray: NONE` at one key and `stroke-dasharray: 4 2` at another. The static declaration reader accepts the case-insensitive CSS keyword, but the animation reader falls through to parsing a number list and discards the whole track.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive test of a CSS keyword
- confidence: sure

## Reopening an outlined marker-only stroke discards its markers
- where: packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke)
- scenario: Round-trip an outlined path with stroke paint none and a registered marker with its own solid fill. Export moves marker-end to a private attribute. On import readStroke sees neither painted stroke nor a public marker and returns undefined. The restoration code returns immediately, dropping the marker reference along with the stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts
- size: function
- cause: stroke existence decided before private marker restoration
- confidence: sure

## Reopening a whole document into an existing scene ignores saved page membership
- where: packages/svg/src/testing/documentScene.ts:44 (reopened)
- scenario: Save a two-page scene whose root belongs to page A but has geometry extending mostly or wholly onto page B, then reopen that file into a fresh scene already containing those same pages. The helper disables saved-page placement whenever an existing scene is supplied. It can assign the root to B or move it to fit instead of keeping its saved placement on A.
- evidence: read
- severity: low
- size: line
- cause: existing-scene check also disables explicit page routing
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

<!-- done: 15 findings, files read: 9 -->
