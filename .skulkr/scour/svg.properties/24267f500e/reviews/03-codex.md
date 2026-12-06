## A small shear can collapse a nonzero image dimension
- where: packages/svg/src/placeBox.ts:39 (placeBox)
- scenario: An image 1000 units wide and 1 unit tall under matrix(100 0 0.002 0.001 0 0) takes the approximate diagonal branch and drops its shear. With matrix(100 -0.001 0 1 0 0), the same branch computes a height of zero from opposite corners even though the image retains a full unit of height along its transformed y edge.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: near-diagonal shortcut measures transformed opposite corners and discards residual shear
- confidence: sure

## Pretty printing gives empty metadata elements text content
- where: packages/svg/src/prettyXml.ts:38 (prettyXml)
- scenario: Serialize document metadata containing an empty `<m:value></m:value>` with pretty enabled. The closing tag counts as a tag, so the formatter puts it on a separate indented line. An XML consumer reading the element's textContent gets whitespace instead of the empty string it gets from compact output.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty elements enter the multiline branch
- confidence: sure

## Valid opacity functions are discarded as invalid declarations
- where: packages/svg/src/properties.ts:303 (PROPERTIES)
- scenario: A rectangle has fill-opacity=".2" and style="fill-opacity:calc(.4 + .4)". The table uses unread to validate this and the other opacity properties, so the winning CSS declaration is rejected and .2 survives. CSS accepts the function and computes .8. Even if the reader cannot evaluate it, the cascade must distinguish a valid unsupported value from an invalid one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partial ratio reader used as a complete CSS grammar
- confidence: sure

## A malformed dash list overrides a valid dash pattern
- where: packages/svg/src/properties.ts:133 (readDashArray)
- scenario: A path with stroke-dasharray="5 2" and style="stroke-dasharray:5,,8" gets [5, 8], and @supports also accepts the malformed declaration. The empty comma-separated item makes the CSS declaration invalid, so the original [5, 2] should win.
- evidence: read
- severity: low
- fix:
- size: function
- cause: delimiter splitting erases empty comma-separated items
- confidence: sure

## Invalid display values make hidden elements visible
- where: packages/svg/src/properties.ts:338 (PROPERTIES)
- scenario: A rectangle has display="none" and style="display:bogus". The inline value wins because display has no invalid-value check. ownValue then reads undefined and the rectangle is drawn. CSS discards bogus and the rectangle stays hidden.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partial display reader has no companion syntax validation
- confidence: sure

## Invalid font-style declarations erase a valid italic value
- where: packages/svg/src/properties.ts:320 (PROPERTIES)
- scenario: A text element has font-style="italic" and style="font-style:itallic". The inline typo survives the cascade and the reader returns undefined, making the text upright. CSS drops the typo and keeps italic. The validator also needs to distinguish valid unsupported values such as oblique with an angle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing validation for a partially modeled property
- confidence: sure

## Invalid text-transform declarations disable valid capitalization
- where: packages/svg/src/properties.ts:329 (PROPERTIES)
- scenario: A text element has text-transform="uppercase" and style="text-transform:upper-case". The winning typo reads as undefined and the text stays lowercase. CSS ignores the typo and applies uppercase.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing validation for a partially modeled property
- confidence: sure

## A length baseline shift can become infinite
- where: packages/svg/src/properties.ts:266 (shiftInEms)
- scenario: A zero-size text parent contains a tspan with font-size="20" and baseline-shift="2px". The parent size passed to shiftInEms is zero. The run carries Infinity as its shift, which cannot represent a two-unit displacement and can produce NaN when the layout converts it back against a zero base size.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts, packages/text/src/runs.ts
- size: design
- cause: conversion to parent ems divides by a legal zero font size
- confidence: sure

## Single-shape clips include geometry that SVG hides
- where: packages/svg/src/readClips.ts:50 (collectClipPaths)
- scenario: A referenced clipPath contains only a rect with display="none". The importer lowers the rectangle and shows whatever falls inside it. The hidden rectangle contributes no clip geometry, so the clip should admit no pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clip lowering ignores the shape's display and visibility
- confidence: sure

## Mixed clip children silently produce only a partial clip
- where: packages/svg/src/readClips.ts:35 (collectClipPaths)
- scenario: A clip contains a rect and a use referencing a second disjoint rect. The importer counts one supported leaf and clips to it without a warning. SVG uses both shapes. Under the documented single-shape limit, it should at least warn and omit the unsupported clip rather than crop away the second rectangle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tests supported-leaf count instead of the number of contributing children
- confidence: sure

## World gradient percentages use the definition's viewport
- where: packages/svg/src/readGradients.ts:163 (coord)
- scenario: A linear gradient defined in the root 400-unit viewport has gradientUnits="userSpaceOnUse" and x2="100%". It fills one rect in that viewport and another in a nested SVG whose viewBox is 100 units wide. The nested rect gets the same 400-unit endpoint before transformation, so it reaches only the first quarter of the ramp. Its x2 should resolve to 100 in the nested viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/readPaint.ts
- size: design
- cause: resolves and caches reference-dependent viewport lengths at definition collection
- confidence: sure

## Interpolation inheritance depends on the XML namespace prefix
- where: packages/svg/src/readGradients.ts:21 (readInterpolate)
- scenario: Bind p to urn:weasel-js:svg. A base linearGradient declares p:interpolate="oklab" and a derived gradient uses href="#base". The base reads oklab, but the derived gradient loses it and blends in the default space. The same derived gradient inherits oklab if p is renamed wzl.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only the literal wzl name is checked along the href chain
- confidence: sure

## Transforming an invalid image width can make the image visible
- where: packages/svg/src/readImage.ts:53 (imageNodeAt)
- scenario: An image with width="-10", height="10", and transform="translate(5)" passes a negative width to the diagonal placement branch. That branch takes Math.abs of the corner distance and returns a visible positive-width image. SVG treats the negative width as invalid and does not draw that box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: negative dimensions reach a placement routine that assumes a valid box
- confidence: sure

## Degenerate linear gradients paint the first stop instead of the last
- where: packages/svg/src/readGradients.ts:180 (readLinearGradient)
- scenario: A linear gradient with x1="0" x2="0" y1="0" y2="0" and red then blue stops imports as an ordinary zero-length ramp. The renderer's linear projection has zero direction and samples the start everywhere, producing red. SVG paints blue, the last stop's color.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the importer preserves coincident endpoints without applying SVG's degenerate-gradient rule
- confidence: sure

## A malformed decoration list wins the cascade
- where: packages/svg/src/properties.ts:212 (readDecoration)
- scenario: A text element has text-decoration="overline" and style="text-decoration:none underline". The reader treats none as a token it can skip and applies underline. CSS disallows none in combination with a line value, so the inline declaration should be dropped and overline should survive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: validates decoration tokens individually without validating their combination
- confidence: sure

## Supports accepts baseline alignments the text importer discards
- where: packages/svg/src/properties.ts:322 (PROPERTIES)
- scenario: A stylesheet uses @supports (dominant-baseline: mathematical) to select a mathematical alignment instead of a fallback. The keyword reader answers true, but parseTextElement treats mathematical as its generic alphabetic fallback. The condition should answer false until the importer carries out the requested alignment.
- evidence: read
- severity: low
- fix: packages/svg/src/readText.ts
- size: function
- cause: validation keywords double as the list of implemented alignments
- confidence: sure

## Supports rejects currentColor for stops that resolve it correctly
- where: packages/svg/src/properties.ts:101 (readSolidColor)
- scenario: A gradient inherits color="red" and its stops are styled in an @supports (stop-color: currentColor) block. The block is skipped because readSolidColor warns when called in isolation. The stop import path resolves currentColor against the cascade before calling that reader, so the same declaration outside the block produces red.
- evidence: read
- severity: low
- fix: packages/svg/src/gradientStops.ts
- size: function
- cause: capability detection tests the unresolved value while actual stop import tests the resolved value
- confidence: sure

## Long acyclic gradient template chains can exhaust the call stack
- where: packages/svg/src/readGradients.ts:96 (inheritedAttr)
- scenario: A generated document defines a long chain of gradients where each references the next and the attributes and stops are on the final template. Resolving the first gradient recurses once per link for each missing attribute and for stops. A chain longer than the runtime stack throws before any node can be imported even though each reference is valid and the chain has no cycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: recursive template resolution is bounded only by the number of elements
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
