## Near-diagonal transforms change image dimensions and drop shear
- where: packages/svg/src/placeBox.ts:37 (placeBox)
- scenario: A 100 by 100 image under matrix(100 0 0.009 0.1 0 0) enters the diagonal fast path and becomes a 10000.9 by 10 rectangle. Its top and bottom edges should each be 10000 units wide and offset from each other by 0.9.
- evidence: read
- severity: low
- size: function
- cause: approximate diagonal test followed by transforming opposite corners
- confidence: sure

## Malformed dash lists override valid declarations
- where: packages/svg/src/properties.ts:133 (readDashArray)
- scenario: A path has stroke-dasharray="4 2" and style="stroke-dasharray: 6,,3". The inline value wins and draws a 6/3 dash pattern. CSS rejects the empty item between commas, so the 4/2 pattern should stand. A support query for the malformed list also returns true.
- evidence: read
- severity: medium
- size: function
- cause: splitting on runs of commas and whitespace discards empty items
- confidence: sure

## An invalid inline font-style erases an earlier italic declaration
- where: packages/svg/src/properties.ts:320 (PROPERTIES)
- scenario: A text element has font-style="italic" and style="font-style: typo". The cascade keeps the unreadable inline value, and the text loses italic. CSS drops the invalid declaration and retains the presentation attribute.
- evidence: read
- severity: medium
- size: function
- cause: font-style has no cascade validator for invalid keywords
- confidence: sure

## Unknown length units override valid stroke widths
- where: packages/svg/src/properties.ts:52 (length)
- scenario: A path has stroke-width="2" and style="stroke-width: 10pzx". The cascade accepts the invalid unit because the reader warns and returns 10. The path should keep its two-unit stroke.
- evidence: read
- severity: medium
- size: function
- cause: length validator conflates unknown CSS units with valid unmodeled units
- confidence: sure

## Text with a zero parent font size receives an infinite baseline shift
- where: packages/svg/src/properties.ts:262 (shiftInEms)
- scenario: A tspan with font-size="16px" and baseline-shift="2px" under text with font-size="0" converts its explicit shift to 2 / 0. The visible span should have a finite two-unit shift.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts
- size: design
- cause: a finite absolute shift is normalized by a potentially zero inherited size
- confidence: sure

## A clip with a direct shape and a use silently clips to only the direct shape
- where: packages/svg/src/readClips.ts:33 (collectClipPaths)
- scenario: A clipPath contains a rect and a use referencing a second rect elsewhere. SVG clips to the union. The collector counts only the direct rect and silently applies a partial clip. Under the collector's stated single-shape policy this definition should warn and leave the target unclipped.
- evidence: read
- severity: medium
- size: function
- cause: counts supported children without checking for unsupported contributing children
- confidence: sure

## A hidden clip shape still cuts out a visible region
- where: packages/svg/src/readClips.ts:45 (collectClipPaths)
- scenario: A clipPath's only rect has style="display: none". SVG's clip region is empty and the target disappears. The collector lowers the rect as usual, leaving the target visible within the rect.
- evidence: read
- severity: medium
- size: design
- cause: clip collection ignores whether the shape contributes geometry
- confidence: sure

## User-space gradient percentages take their viewport from the definition
- where: packages/svg/src/readGradients.ts:157 (coord)
- scenario: An outer SVG has viewBox="0 0 200 200" and defines a userSpaceOnUse linear gradient with x2="100%". A rect referencing it is inside a nested SVG with width="50" and height="50". The gradient ends at x=200 even though its reference viewport is 50 units wide. The same definition must resolve differently for consumers in differently sized viewports.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts, packages/svg/src/parse.ts
- size: design
- cause: percentage lengths are resolved once at definition collection
- confidence: sure

## An aliased namespace drops interpolation on a referenced gradient
- where: packages/svg/src/readGradients.ts:20 (readInterpolate)
- scenario: A base linear gradient has alt:interpolate="oklab" with alt bound to urn:weasel-js:svg. It reads as Oklab when used directly. A second gradient with href="#base" inherits its stops but uses default interpolation, so equivalent references produce different colors.
- evidence: read
- severity: low
- size: function
- cause: the namespace-aware lookup checks only the referring element
- confidence: sure

## Renaming the Weasel XML prefix makes conic and mesh paints disappear
- where: packages/svg/src/readGradients.ts:33 (collectGradients)
- scenario: An XML editor rewrites a serialized wzl:conicGradient or wzl:meshGradient to use the prefix alt with the same namespace URI. Its url reference no longer resolves, so import loses the gradient even though the XML namespace and local name are unchanged.
- evidence: read
- severity: low
- fix: packages/svg/src/elements.ts
- size: function
- cause: definition collection matches qualified tag names using a hard-coded prefix
- confidence: sure

## Translating an image can turn a rejected negative dimension into a visible box
- where: packages/svg/src/readImage.ts:59 (imageNodeAt)
- scenario: An image has width="-20", height="10", and transform="translate(30 0)". The negative width passes through the length reader. Placement takes the absolute difference between corners and imports a drawable 20-by-10 image. SVG treats a negative dimension as invalid, and translating the image must not create a visible box.
- evidence: read
- severity: low
- size: function
- cause: negative dimensions reach corner-based box normalization
- confidence: sure

## Files read

packages/svg/src/pbt.fixture.ts
packages/svg/src/placeBox.ts
packages/svg/src/prettyXml.ts
packages/svg/src/properties.ts
packages/svg/src/readClips.ts
packages/svg/src/readGradients.ts
packages/svg/src/readImage.ts

<!-- done: 11 findings, files read: 7 -->
