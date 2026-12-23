## Animation bases resurrect presentation attributes removed by the cascade

- where: packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)
- scenario: A rectangle inside a blue group has `fill="red" style="fill:revert"` and a fill animation with only a `to` value. Static parsing inherits blue after the cascade clears the rectangle's fill. The animation reads the raw red attribute back as its starting value instead of starting from blue.
- evidence: read
- severity: medium
- fix: none beyond where
- size: line
- cause: raw attribute fallback bypasses the cascade for properties it already handles
- confidence: sure

## Namespaced metadata loses mixed text and sibling order on round-trip

- where: packages/svg/src/types.ts:21 (NamespaceMeta)
- scenario: With namespace `m` declared in parse and serialize options, metadata `<m:label>before<m:b>bold</m:b>after</m:label>` loses both surrounding text segments. Children ordered `m:a, m:b, m:a` are also grouped by name, losing their original interleaving. Both change the XML payload the public contract says will round-trip losslessly.
- evidence: read
- severity: medium
- fix: packages/svg/src/readMeta.ts, packages/svg/src/metaXml.ts
- size: design
- cause: the metadata model stores text and child elements separately and buckets children by tag
- confidence: sure

## A fill animation cannot start from a resolved currentColor

- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: A rectangle with `color="red" fill="currentColor"` and `<animate attributeName="fill" to="blue" dur="1s"/>` is statically red. The animation base returns the literal `currentColor`, which the color animation reader rejects, so the to-only animation cannot interpolate from red.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: animation bases return unresolved paint keywords
- confidence: sure

## Page backgrounds inside page groups become editable scene marks

- where: packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)
- scenario: Draft a page group containing a background path marked `wzs:role="background"` followed by a normal shape. The root-only check lets the page walker draft both paths as marks on the page. The documented result is one shape draft, with the background left out.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: line
- cause: background filtering stops at the top level
- confidence: sure

## Fit-clamping an imported text frame leaves its edge and shadow oversized

- where: packages/svg/src/unpackFiles.ts:42 (scaleDraftData)
- scenario: Drop a 4,000-unit framed text box with a 20-unit edge and a shadow offset of 40 into an 800-unit viewport. Its pose and padding shrink by 0.18, but the edge and offset still render at 20 and 40 world units instead of 3.6 and 7.2. Shadow blur is likewise left at source scale.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: the fit clamp omits world-space edge and shadow fields
- confidence: sure

## A symbol's fill is replaced by its enclosing group's fill on export or unpack

- where: packages/svg/src/use.ts:75 (parseUse)
- scenario: A symbol sets blue fill and contains a rectangle with no fill declaration. Place its use inside a red-filled group. The rectangle resolves blue in the copy, but its inheritance flag still points to the red outer group. Serializing or unpacking the parsed tree draws it red instead of blue. The same path affects stroke set on the symbol.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: the symbol updates resolved style without updating the enclosing paint source
- confidence: sure

## Referencing a symbol discards its own opacity and transform

- where: packages/svg/src/use.ts:74 (parseUse)
- scenario: A symbol with `opacity="0.5" transform="translate(10 0)"` contains a rectangle and is referenced by a use at the origin. Its children are lowered directly under the use's matrix and style, so the rectangle stays opaque at the origin. Rendering the symbol instance applies its translation and composites its contents at half opacity.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts
- size: function
- cause: symbol expansion bypasses container-level effects
- confidence: sure

## Scaling a use loses the scaled width of strokes inherited from an enclosing group

- where: packages/svg/src/use.ts:53 (parseUse)
- scenario: A group with `stroke="black" stroke-width="2"` contains a use with `transform="scale(3)"` referencing an unstyled line. The copy has width 6 after baking, but retains the outer stroke inheritance flag. It serializes or unpacks at width 2 because the outer group is still the paint source.
- evidence: read
- severity: medium
- fix: packages/svg/src/parse.ts, packages/svg/src/groupPaint.ts
- size: function
- cause: baked use transform changes stroke metrics without invalidating group inheritance
- confidence: sure

## Warm-up can reject on a paint the serializer removes

- where: packages/svg/src/warm.ts:24 (svgNeeds)
- scenario: Give a path a stroke with a lazy gradient paint kind and a non-finite dash entry. The serializer drops the entire stroke in `withDashesResolved` before registering paint servers. Warm-up registers the raw stroke, invokes its loader, and can reject when that loader fails even though export has no use for it.
- evidence: read
- severity: low
- fix: packages/svg/src/serialize.ts
- size: function
- cause: warm-up runs the paint pre-pass on a different tree from export
- confidence: sure

## Failed outline loads never reach the warm-up diagnostic sink

- where: packages/svg/src/warm.ts:79 (warmSvg)
- scenario: Export in outline mode with a font whose registered outline parser fails. The outline loader logs its own warning and resolves with failed status, and the text outline helper discards that status. Warm-up sees a fulfilled promise and sends no font diagnostic to the supplied report callback, although export falls back to live text.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts, packages/font/src/warmFonts.ts
- size: function
- cause: diagnostic collection only observes promise rejections
- confidence: sure

## Stroke-width animations lose a font-relative starting width

- where: packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)
- scenario: A group sets `font-size="20" stroke="black" stroke-width="0.2em"`. A child path animates `stroke-width` to 8 without a from value. The static style computes a 4-unit stroke, but the animation base is the raw `0.2em`, rejected by the numeric animation reader. The path never animates from 4 to 8.
- evidence: read
- severity: medium
- fix: none beyond where
- size: function
- cause: the base lookup skips computed lengths from the style cascade
- confidence: sure

## Empty imports can silently consume a cascade slot

- where: packages/svg/src/unpackFiles.ts:112 (unpackSvgFiles)
- scenario: Drop an SVG whose only draft is a saved path effect with no baked children, followed by an ordinary SVG. Drafting preserves the empty effect group, so the earlier emptiness check passes. Spec generation drops the group because there is no derivation or fallback drawing. Ingestion submits an empty op batch, emits no skip warning, and offsets the ordinary SVG as though a previous file landed.
- evidence: read
- severity: low
- fix: none beyond where
- size: line
- cause: the empty-file check runs before spec generation can drop drafts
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
<!-- done: 12 findings, files read: 9 -->
