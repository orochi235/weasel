## A to-animation of a rounded rectangle starts without the effective radius
- where: packages/svg/src/underlyingValue.ts:35 (ownValueOf)
- scenario: A rectangle with width 100, height 60 and ry="10" has an effective rx of 10. An animate child with attributeName="rx" to="20" dur="1s" is discarded because the base lookup returns null. It should interpolate from the radius supplied by ry, as static rectangle geometry already does.
- evidence: read
- severity: medium
- fix: packages/svg/src/smil.ts, packages/svg/src/shapes.ts
- size: function
- cause: raw attribute lookup omits the other radius fallback
- confidence: sure

## Animation baselines accept a CSS geometry value the static shape ignores
- where: packages/svg/src/underlyingValue.ts:35 (ownValueOf)
- scenario: A rectangle with x="20" and style="x:40" is placed at x=20 because geometryAttribute rejects a nonzero unitless CSS length. Adding a to-animation of x to 60 starts the track at 40 because underlyingValueOf returns the CSS declaration and the animation's SVG length reader accepts unitless numbers.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssGeometry.ts
- size: function
- cause: independent geometry cascade for animation bases
- confidence: sure

## A wide SVG group takes quadratic work to compute its drop bounds
- where: packages/svg/src/unpackFiles.ts:57 (treeBounds)
- scenario: Dropping an exported map with 30,000 drawable paths under one layer group repeatedly copies the group's accumulated child array, performing roughly 450 million reference copies before insertion. Appending each child to its existing bucket would build the same index in linear time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: copying the sibling list on every insertion
- confidence: sure

## A symbol instance uses the outer viewport for percentage geometry
- where: packages/svg/src/use.ts:98 (drawSymbol)
- scenario: In a 400 by 200 root SVG, a symbol containing a rect with width="100%" and height="100%" is instanced with use width="40" height="20". Even with no viewBox involved, the rectangle resolves percentages against the outer SVG and comes out 400 by 200. The use dimensions should establish the symbol's 40 by 20 viewport.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts, packages/svg/src/useInstances.ts
- size: design
- cause: symbol draw never establishes an instance viewport
- confidence: sure

## Paint-order warns about a fill that a straight line cannot draw
- where: packages/svg/src/unreadProperties.ts:28 (paintsInOrder)
- scenario: A line with stroke="black" and paint-order="stroke", with default fill and no markers, produces a warning that the browser's paint order was lost. A line has no fill area, so putting the stroke before its fill makes no visual difference.
- evidence: read
- severity: low
- fix: packages/svg/src/dropped.ts
- size: function
- cause: paint-order equivalence treats all shapes as fillable
- confidence: sure

## Outline warmup misses load failures on the font variant selected for export
- where: packages/svg/src/warm.ts:100 (loadOutlinesOf)
- scenario: Outline export requests weight 500 of a font registered only at weight 400. The atlas resolves to 400 successfully, but the registered 400 outline source fails to load. loadTextOutlines attempts that resolved variant and settles, then warmSvg only checks the unregistered 500 outline slot. Warmup resolves without a font diagnostic even though the selected outline source failed.
- evidence: read
- severity: medium
- fix: packages/text/src/textToPath.ts
- size: function
- cause: checking requested slots after loading resolved slots
- confidence: sure

## SVG drop fitting excludes the visible width of strokes
- where: packages/svg/src/unpackFiles.ts:59 (treeBounds)
- scenario: Drop a 300-unit horizontal path with a 200-unit stroke into a viewport 100 units high and wide enough to fit the path horizontally. The centerline box has zero height, so the height check imposes no scale and the inserted stroke extends beyond both viewport edges. The fit calculation should include the world-space stroke when enforcing the 90% viewport limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fit bounds fold pose boxes alone
- confidence: sure

## The mark option documents a child requirement the importer does not enforce
- where: packages/svg/src/unpack.ts:89 (SvgNodesToKitDraftsOptions.mark)
- scenario: A caller's mark predicate claims a group containing exactly one path. Following the option's documentation, the caller expects a group because the second element is missing. The draft walker accepts an absent second element and emits a mark instead, so the documented condition cannot be used to predict the output tree.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation omits the allowed single-child case
- confidence: sure

## Files read

packages/svg/src/underlyingValue.ts
packages/svg/src/unpack.ts
packages/svg/src/unpackFiles.ts
packages/svg/src/unreadProperties.ts
packages/svg/src/use.ts
packages/svg/src/useInstances.ts
packages/svg/src/userScale.ts
packages/svg/src/viewBox.ts
packages/svg/src/viewportUnits.ts
packages/svg/src/warm.ts

<!-- done: 8 findings, files read: 10 -->
