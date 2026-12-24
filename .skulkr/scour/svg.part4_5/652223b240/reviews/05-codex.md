## Blank lines beyond the tspan count cap lose their vertical space in browsers

- where: packages/svg/src/tspanLines.ts:70 (linesXml)
- scenario: Export unlaid text containing A, 10,001 newlines, and B at 1 user unit per line. The writer puts dy="10000" on an empty tspan and dy="1" on B. Browsers skip the empty tspan's positioning, so B lands 1 unit below A instead of 10,001. The importer restores the breaks from the metadata.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts
- size: function
- cause: visual offset split across empty tspans
- confidence: sure

## A CRLF divided by a styling boundary renders as two line breaks

- where: packages/svg/src/tspanLines.ts:87 (linesXml)
- scenario: Export unlaid text with bold run "A\r" followed by italic run "\nB", and plain text "A\r\nB". Each run is split separately, so B gets two pitches of dy. The same text in one run, or in the canvas layout, treats CRLF as one break and puts B one pitch below A.
- evidence: read
- severity: low
- fix: packages/svg/src/hardBreaks.ts
- size: function
- cause: line-break tokenization restarts at run boundaries
- confidence: sure

## A stated zero-distance line step is left out of the mean pitch

- where: packages/svg/src/tspanLines.ts:192 (LineTracker.startsLine)
- scenario: Import three explicitly stepped tspans at y=0, y=0, and y=20, with data-weasel-lines="1" on the second and third and font-size="10". The reader preserves two breaks but counts only the 20-unit step in its mean. It lays the baselines 40 units apart overall when the original first-to-last span was 20.
- evidence: read
- severity: low
- fix: packages/svg/src/tspanLines.ts
- size: function
- cause: zero-distance steps excluded from pitch samples
- confidence: sure

## A paint target can be mistaken for a CSS transform when its SVG id contains the transform prefix

- where: packages/svg/src/transformTarget.ts:12 (transformSplit)
- scenario: Parse an SVG path with id="badge.transform.css:label" and an opacity animation, then export the clip. Its generated target "badge.transform.css:label.opacity" is classified as a CSS transform on "badge" because the suffix starts with "css:". The writer skips the opacity track as an unsupported transform.
- evidence: read
- severity: low
- fix: packages/svg/src/cssTransformTrack.ts
- size: function
- cause: prefix-only CSS transform type check
- confidence: sure

## A stretched rounded path measures screen-space dash phase on a different curve

- where: packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)
- scenario: Serialize a dashed pixel-width stroke trimmed beyond the rounded bend of an L-shaped path under a group scaled 2× horizontally. The emitted stroke follows the locally resolved rounded curve stretched by the group. Phase measurement transforms the editable corner spec and resolves it again as a round corner of mean-scaled radius. Its arc length to the cut differs from the stretched curve's, putting the first dash at the wrong phase.
- evidence: read
- severity: medium
- fix: packages/svg/src/trimmedStroke.ts
- size: function
- cause: corners resolved after the nonuniform transform
- confidence: sure

## A nonuniform pose moves the trim cut of outlined text with a pixel-width stroke

- where: packages/svg/src/textOutlines.ts:32 (svgTextOutlines)
- scenario: Outline text with a solid pixel-width stroke trimmed to its first quarter under a 2× horizontal stretch. With neither a world-width stroke nor a radial gradient, needsFrame declines to retain the pose frame. The trim fraction is then measured along the already stretched glyph perimeter and cuts at a different glyph point. The path export in kitLeaf remaps such a trim from the local curve position when baking a pose.
- evidence: read
- severity: low
- fix: packages/svg/src/trimmedStroke.ts
- size: function
- cause: trim endpoints carried through a nonuniform transform as unchanged fractions
- confidence: likely

## Path nodes allow a rotation that the framed writer silently drops

- where: packages/svg/src/types.ts:126 (SvgPathNode)
- scenario: A typed serializer caller constructs a path with a nonuniform frame and adds rotation: Math.PI / 4 through a common leaf rotation update. Both fields typecheck, but the framed writer removes rotation and emits only frame. The documented mutual exclusion belongs in the type so callers must choose one representation.
- evidence: read
- severity: low
- fix: packages/svg/src/framedWrite.ts
- size: design
- cause: mutually exclusive transforms declared as independent optional fields
- confidence: sure

## The two-keyword form of CSS white-space loses preserved spaces

- where: packages/svg/src/textWhitespace.ts:22 (preservesSpace)
- scenario: Import `<text style="white-space: preserve nowrap">A  B</text>`. These two CSS keywords specify the same whitespace behavior as `pre`. The property reader accepts `pre` but returns no value for the two-keyword form, so the importer falls through to default collapse and produces "A B".
- evidence: read
- severity: low
- fix: packages/svg/src/propertyText.ts
- size: function
- cause: whitespace shorthand read as a single keyword
- confidence: sure

## Files read

packages/svg/src/textOutlines.ts
packages/svg/src/textWhitespace.ts
packages/svg/src/transform.ts
packages/svg/src/transformTarget.ts
packages/svg/src/trimmedStroke.ts
packages/svg/src/tspanLines.ts
packages/svg/src/types.ts

<!-- done: 8 findings, files read: 7 -->
