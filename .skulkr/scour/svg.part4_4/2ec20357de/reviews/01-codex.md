## Declared namespace metadata loses mixed text and sibling ordering
- where: packages/svg/src/types.ts:21 (NamespaceMeta)
- scenario: Parse and serialize a declared `<m:label>Before<m:b/>after</m:label>` or the children `<m:a/><m:b/><m:a/>`. The mixed text is discarded, and the children are grouped by name, putting both a elements before b. The advertised lossless round trip cannot represent either input.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/metaXml.ts
- size: design
- cause: metadata stores text and children separately and groups children by local name
- confidence: sure

## Animation base lookup revives reverted presentation attributes
- where: packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)
- scenario: A rect has `opacity="0.25"` and author CSS sets `opacity: revert` plus an animation with only a to keyframe. The cascade removes the author opacity, but the animation reads the raw attribute again and starts from 0.25 instead of the initial 1.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: raw attribute fallback after cascade resolution
- confidence: sure

## Import permanently registers markers even when their drafts are dropped
- where: packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)
- scenario: Repeatedly unpack documents with distinct custom marker geometry and a leaf callback returning null for every leaf. Every call returns no nodes but adds entries to the process-wide marker registry. There is no bound and the unregister callbacks are discarded.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: eager global registration without a lifetime
- confidence: sure

## Fit-clamped text frames retain full-size edge and shadow metrics
- where: packages/svg/src/unpackFiles.ts:34 (scaleDraftData)
- scenario: Drop a Weasel SVG containing a text frame with a 6-unit shadow blur, 4-unit edge, and 100-unit minimum width into a viewport that shrinks it by half. Font size, padding, and pose halve, but the edge, shadow, and minimum dimensions retain their source lengths.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: fit scaling omits restored text-frame fields
- confidence: sure

## Drop fit and centering ignore content outside a mark's pose
- where: packages/svg/src/unpackFiles.ts:93 (unpackSvgFiles)
- scenario: Drop a single exported mark whose 20-unit shape has an unclipped child 1,000 units away. The mark draft has the shape's own pose and the child has its own draft. The fit only measures the root mark, so the shape is centered unscaled and the child can arrive offscreen.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: root draft poses are treated as subtree bounds
- confidence: sure

## Animations lose the underlying color of currentColor paints
- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: Import a rect with `color="red" fill="currentColor"` and a CSS animation whose only fill keyframe is `to { fill: blue }`. Static import resolves red, but the base lookup returns the keyword, which the animation's color reader rejects. The track has no red start or red return value.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: base lookup returns the declared paint before resolving currentColor
- confidence: sure

## Animations lose font-relative stroke widths as their base
- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: A group sets `font-size="20" stroke-width="2em"`, and a child with a stroke has a CSS animation with only a to keyframe of `stroke-width: 10px`. The static stroke is 40 units wide, but the base lookup returns the uncomputed 2em. The animation reader rejects it, and the track lacks the 40-unit start and rest.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: inherited font-relative lengths bypass computed style
- confidence: sure

## A symbol's own opacity disappears when instanced
- where: packages/svg/src/use.ts:75 (parseUse)
- scenario: A symbol with `opacity=".5"` holds an opaque rect and is drawn by a use. The symbol branch derives inherited properties and returns the children directly, so the rect arrives opaque. The symbol's opacity should apply to the instance as a whole.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: symbol expansion skips element-level opacity
- confidence: sure

## Symbol references bypass conditional rendering on the symbol
- where: packages/svg/src/use.ts:56 (parseUse)
- scenario: A symbol with `systemLanguage="fr"` holds a rect and the importer evaluates the file in English. Referencing it by use draws the rect because the target itself bypasses the conditional check used for every ordinary referenced element.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: symbol expansion draws children without checking the target's conditions
- confidence: sure

## Reused geometry resolves percentages against the definition's viewport
- where: packages/svg/src/use.ts:72 (parseUse)
- scenario: Define a rect with `width="50%"` in the defs of a 400-unit root SVG, then reference it from a nested 100-unit SVG. The rect width resolves to 200 in the imported instance because length lookup walks the original target's ancestors. In the instance the nearest viewport is 100 units, so the width should be 50.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts, packages/svg/src/parse.ts
- size: design
- cause: the instance carries its style and transform but no viewport context
- confidence: sure

## Exhausted use budgets still enumerate each rejected target's descendants
- where: packages/svg/src/use.ts:61 (parseUse)
- scenario: An exported sprite document contains a group with tens of thousands of descendants and thousands of use references to it. After the expansion budget is exhausted, every remaining reference still builds and measures a descendant collection before being rejected, so parse time can grow with the product of target size and reference count despite the budget.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: budget exhaustion checked after descendant enumeration
- confidence: sure

## Live SVG warming omits the face used for line positioning
- where: packages/svg/src/warm.ts:31 (svgNeeds)
- scenario: Serialize ordinary live text with a cold lazy face that provides ascent and descent metrics. With no layout callback, SVG serialization uses those metrics for its leading offset. Warming skips the face, so an export after warmSvg can omit the dy that serializing the same text with the face already loaded writes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: needs collection accounts for script sizing and layout but omits live leading
- confidence: sure

## Failed outline loads bypass the warming diagnostic sink
- where: packages/svg/src/warm.ts:79 (warmSvg)
- scenario: Warm an outline export for an outline-only family with a broken font file and provide a report callback. The outline loader records failed status and resolves, so the callback receives no font diagnostic even though the text cannot be exported as that face's outlines.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts
- size: function
- cause: diagnostics observe promise rejection while outline failures resolve as statuses
- confidence: sure

## Files read
packages/svg/src/types.ts
packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/use.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts
<!-- done: 13 findings, files read: 9 -->
