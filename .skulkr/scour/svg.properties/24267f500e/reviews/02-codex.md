## A small skew can collapse a wide image to zero height
- where: packages/svg/src/placeBox.ts:37 (placeBox)
- scenario: A 1000 × 1 image at the origin under matrix(10 -0.001 0 1 0 0) takes the axis-aligned shortcut because the skew falls below the relative epsilon. Its opposite corners both have y=0, so the shortcut returns height zero even though the transformed quadrilateral has area 10000.
- evidence: read
- severity: medium
- size: line
- cause: diagonal shortcut uses a relative coefficient tolerance and measures only opposite corners
- confidence: sure

## Valid CSS math declarations lose their cascade position for opacity and miter limit
- where: packages/svg/src/properties.ts:303 (PROPERTIES)
- scenario: With a presentation attribute fill-opacity="0.2" and a winning stylesheet declaration fill-opacity: calc(0.5), the 'unread' policy removes the stylesheet declaration and lets 0.2 win. The same validator policy affects opacity, stroke-opacity, stop-opacity, stroke-miterlimit and font-weight. The declaration is valid CSS and should keep its cascade position even if the reader cannot evaluate it.
- evidence: read
- severity: medium
- size: line
- cause: partial numeric readers are marked as complete grammars
- confidence: sure

## Malformed dash lists can override valid dashes
- where: packages/svg/src/properties.ts:133 (readDashArray)
- scenario: With stroke-dasharray="4 2" and an inline stroke-dasharray: 8,,3, splitting on runs of commas and whitespace returns [8, 3]. CSS rejects the repeated separator and leaves the original pattern. Leading or trailing commas also disappear, and @supports accepts the malformed values.
- evidence: read
- severity: medium
- size: function
- cause: list tokenization discards empty comma-separated entries
- confidence: sure

## Invalid font-style values mask lower-ranked styles
- where: packages/svg/src/properties.ts:320 (PROPERTIES)
- scenario: A text element with font-style="italic" and style="font-style:itallic" loses the italic declaration when the inline value wins and then returns undefined from the reader. CSS discards the invalid keyword and retains italic.
- evidence: read
- severity: medium
- size: line
- cause: no invalid-value predicate for the font-style entry
- confidence: sure

## An invalid paint-server fallback is reported as honored
- where: packages/svg/src/properties.ts:87 (readPaint)
- scenario: @supports (fill: url(#missing) bogus) passes because parsePaintAttr returns a reference and silently drops the unrecognized fallback. The declaration's invalid tail should prevent it from being honored, and an invalid inline value of this form should not override a valid fill.
- evidence: read
- severity: medium
- fix: packages/svg/src/color.ts
- size: function
- cause: paint-server parsing accepts the reference even when the fallback fails grammar validation
- confidence: sure

## Clip definitions silently use a partial outline when one child is unsupported
- where: packages/svg/src/readClips.ts:33 (collectClipPaths)
- scenario: A clip containing a rect and a separate <use href="#other"> produces just the rect outline with no warning. SVG clips to the union of the two silhouettes. Under this function's documented single-shape policy, a union it cannot lower should warn and leave the referencing element unclipped.
- evidence: read
- severity: medium
- size: function
- cause: the single-shape check counts only supported child tags
- confidence: sure

## A hidden clip shape still contributes its silhouette
- where: packages/svg/src/readClips.ts:44 (collectClipPaths)
- scenario: A group referencing a clip whose sole rect has display="none" still shows the part inside that rect. A non-rendered clip child contributes no area, so the empty clip should hide the entire group.
- evidence: read
- severity: medium
- size: function
- cause: clip lowering ignores the child’s display and visibility
- confidence: sure

## Namespace aliases make private gradient definitions disappear
- where: packages/svg/src/readGradients.ts:43 (collectGradients)
- scenario: An editor rewrites xmlns:wzl="urn:weasel-js:svg" to xmlns:kit="urn:weasel-js:svg" and renames <wzl:conicGradient> to <kit:conicGradient>. The element retains the same expanded name, but the gradient index skips it and its paint reference loses the conic gradient. The defs warning pass also treats the local name as known, so it gives no warning about the dropped definition.
- evidence: read
- severity: low
- fix: packages/svg/src/elements.ts
- size: function
- cause: gradient indexing matches qualified tag names against a fixed prefix
- confidence: sure

## An inherited interpolation space overrides the derived gradient's own aliased attribute
- where: packages/svg/src/readGradients.ts:20 (readInterpolate)
- scenario: A linear gradient sets kit:interpolate="oklch" with kit bound to urn:weasel-js:svg and references a template with wzl:interpolate="oklab". The lookup walks the template chain for the literal wzl name before checking the derived element's namespace-aware attribute, so it blends in oklab instead of oklch. A template attribute written under an alias is also missed when the derived gradient has no override.
- evidence: read
- severity: low
- size: function
- cause: namespace-aware lookup happens outside the inheritance walk
- confidence: sure

## Long gradient template chains can throw out of parseSvg
- where: packages/svg/src/readGradients.ts:89 (inheritedAttr)
- scenario: A generated SVG declares enough sequential href-linked gradients to exceed the JavaScript call stack, with the first gradient pointing forward through the entire chain and no gradientTransform on any link. The first inherited attribute lookup throws a RangeError. Gradient collection runs before parseSvg's traversal error handler, so the caller gets an exception instead of a parse result. The stops walk uses the same unbounded recursion.
- evidence: read
- severity: low
- size: function
- cause: acyclic href traversal consumes one call frame per link
- confidence: sure

## A transform can turn an invalid negative image dimension into a painted image
- where: packages/svg/src/readImage.ts:54 (imageNodeAt)
- scenario: An image with width="-20", height="10" and transform="translate(5 0)" reaches placeNode with width -20. The axis-aligned placement path takes the absolute span and returns a drawable image of width 20. A negative SVG image width is invalid and should never become a positive display box because of translation.
- evidence: read
- severity: medium
- size: function
- cause: image dimensions reach affine placement without range validation
- confidence: sure

## Supports rejects currentColor for stops that the gradient importer resolves
- where: packages/svg/src/properties.ts:101 (readSolidColor)
- scenario: A stop inherits color="red" and sets stop-color: currentColor. The gradient stop reader resolves the value to red before calling the property reader, with no warning. Yet @supports (stop-color: currentColor) fails because its probe passes the raw keyword and receives the black-fallback warning. The supports test currently expects this rejection despite the stylesheet declaration being honored.
- evidence: read
- severity: medium
- fix: packages/svg/src/gradientStops.ts, packages/svg/src/supports.test.ts
- size: function
- cause: supports does not take the currentColor resolution path used during import
- confidence: sure

## The invalid decoration none underline applies an underline
- where: packages/svg/src/properties.ts:212 (readDecoration)
- scenario: Inline text-decoration: none underline supersedes a valid text-decoration="line-through", yielding an underlined run and making @supports return true. CSS requires none to stand alone, so the inline declaration should be discarded and the line-through retained.
- evidence: read
- severity: low
- size: function
- cause: decoration tokens are accepted independently without validating the line combination
- confidence: sure

## An absolute baseline shift under zero-size text divides by zero
- where: packages/svg/src/properties.ts:262 (shiftInEms)
- scenario: A text element with font-size="0" contains a visible tspan with font-size="16" and baseline-shift="4px". Conversion divides 4 by the inherited size 0 and places Infinity in the run. The explicit 4px shift should stay finite even though the parent's text has zero size.
- evidence: read
- severity: low
- fix: packages/svg/src/readRuns.ts, packages/text/src/runs/resolveRuns.ts
- size: design
- cause: absolute shift is represented only as a multiple of a potentially zero inherited size
- confidence: sure

## Cropped-image recognition discards sibling artwork in an edited export
- where: packages/svg/src/readImage.ts:78 (parseCroppedImage)
- scenario: Add a visible rect beside the nested svg inside a serialized data-weasel-image group. The recognizer finds the original viewport and image anywhere among the children, returns a single SvgImageNode, and discards the added rect. The documented ordinary-group fallback should apply once the marked group no longer matches the cropped-image shape.
- evidence: read
- severity: medium
- size: function
- cause: structural detection only checks for the existence of two descendants
- confidence: sure

## Files read
packages/svg/src/pbt.fixture.ts
packages/svg/src/placeBox.ts
packages/svg/src/prettyXml.ts
packages/svg/src/properties.ts
packages/svg/src/readClips.ts
packages/svg/src/readGradients.ts
packages/svg/src/readImage.ts

<!-- done: 15 findings, files read: 7 -->
