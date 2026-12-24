## A CRLF split across styled runs is drawn as two line breaks
- where: packages/svg/src/tspanLines.ts:88 (linesXml)
- scenario: Serialize live text without a supplied layout using runs `[{text: "AB\r"}, {text: "\nAB", bold: true}]`. The SVG moves the second AB down by two pitches. Text layout treats this very split as one break, as covered by packages/text/src/layout/lineBreakWrap.test.ts, and the SVG should place the second AB one pitch down.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts
- size: function
- cause: hard breaks tokenized independently per styled run
- confidence: sure

## Long runs of blank lines lose most of their vertical spacing in SVG viewers
- where: packages/svg/src/tspanLines.ts:72 (linesXml)
- scenario: Export A followed by 10,001 newlines and B with a pitch of 1, the same input as the writer's cap test. It places 10,000 units of dy on an empty tspan and just 1 on the tspan containing B. SVG viewers skip the empty tspan's dy, so B appears one unit below A instead of 10,001. The private reader needs the capped counts, while visible positioning needs the full distance.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts, packages/svg/src/readRuns.ts
- size: function
- cause: visual advance assigned to empty bookkeeping elements
- confidence: sure

## Non-scaling dash phase is measured on the wrong rounded corner under an uneven scale
- where: packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)
- scenario: Serialize a polygon with a round corner, a dashed pixel-width stroke, and a trim starting inside the rounded corner, under a group with transform scale(2,1). The cut is taken from the locally resolved corner, which SVG stretches with the group. The phase is instead measured on a corner regenerated after the transform with a radius multiplied by the mean scale. The analogous curve position and its distance from the run start differ, so the trimmed dash pattern jumps relative to the same untrimmed stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/trimmedStroke.ts
- size: line
- cause: corner specifications transformed before expansion
- confidence: sure

## The vertical alignment documentation omits live SVG layout placement
- where: packages/svg/src/types.ts:218 (SvgTextNode.verticalAlign)
- scenario: Serialize bottom-aligned live text with the engine's text layout supplied through SerializeOptions.textLayout. The field documentation says other readers draw it top-aligned, while textXml writes the supplied layout's line positions and only warns about top alignment when it has no usable layout.
- evidence: read
- severity: low
- fix: packages/svg/src/types.ts
- size: line
- cause: documentation describes only the fallback writer
- confidence: sure

## Outlining text silently makes its fill animation ineffective
- where: packages/svg/src/textOutlines.ts:31 (svgTextOutlines)
- scenario: Export an animated text node with a loaded outline face and a `label.fill` track using the outline text mode. The animated serializer plans the track for the text and writes it on the group carrying id `label`. Every glyph path states its own fill, so the group's animated fill never reaches them and the text stays its original color. Export should carry the effect or report the loss through onWarn.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/plan.ts, packages/svg/src/textModes.ts
- size: design
- cause: animation targets resolved before text lowering
- confidence: sure

## Files read

packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/transformTarget.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts

<!-- done: 5 findings, files read: 7 -->
