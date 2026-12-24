## A stroke-box transform inside a use copy measures the original stroke
- where: packages/svg/src/underlyingValue.ts:30 (inheritedValueOf)
- scenario: Define an unstroked rectangle in defs with transform-box:stroke-box, transform-origin:0% 0%, and a CSS rotation. Reference it with a use that supplies a black stroke 10 units wide. The path gets that stroke from the use, but cssTransformBox measures its origin through underlyingValueOf and styleAt, which follow the original DOM ancestry. The origin stays on the fill corner instead of moving 5 units outward on each axis with the copied stroke.
- evidence: read
- severity: medium
- fix: packages/svg/src/styleAt.ts, packages/svg/src/cssTransformBox.ts
- size: function
- cause: physical ancestry used for copied geometry
- confidence: sure

## To-only geometry animation starts from a rejected CSS declaration
- where: packages/svg/src/underlyingValue.ts:36 (ownValueOf)
- scenario: A rect has width="10" and style="width:30", with an animate element moving width to 50 over one second. geometryAttribute rejects the nonzero unitless CSS width and draws the rectangle at 10. The underlying-value reader gives the SMIL length reader the raw 30, so the to-only animation starts from 30 instead of the drawn 10.
- evidence: read
- severity: low
- fix: packages/svg/src/cssGeometry.ts
- size: function
- cause: duplicate geometry value resolution
- confidence: sure

## A use inside a definition can be rejected despite an acyclic drawing tree
- where: packages/svg/src/use.ts:66 (parseUse)
- scenario: A group g contains a defs holding use u with href="#g", followed by a visible rect. A top-level use references "#u". Drawing g through u would draw the rect and skip defs, so the walk never reenters u. target.contains(el) rejects the reference before the walk can draw the rect.
- evidence: read
- severity: low
- size: line
- cause: physical containment treated as recursion
- confidence: sure

## Flattening a page group can discard its children's inherited paint
- where: packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)
- scenario: Import a wzs page group with fill="red" and a rectangle with no fill of its own. The parser records the rectangle as inheriting the group's fill. visitPage discards the page draft but passes groupTakes for that page to the rectangle, which can emit 'inherit' even though its emitted parent has no such fill. The page's red should be materialized on the rectangle.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: function
- cause: paint inheritance through an omitted container
- confidence: sure

## Fit bounds can omit visible children of a clipped mark
- where: packages/svg/src/unpackFiles.ts:58 (treeBounds)
- scenario: Drop an exported mark with clipped children and an unclipped baked copy outside the mark's pose. visitMark assigns the clip to the mark and attaches the extra copy as a further child. treeBounds stops at any clip flag, so it gives the copy no weight in viewport fit or drop centering even when that extra child is represented as drawing outside the clipped portion in the SVG.
- evidence: read
- severity: low
- fix: packages/svg/src/draftWalk.ts
- size: design
- cause: child-only clip scope collapsed into a mark-wide clip
- confidence: likely

## Flat SVG groups make file placement copy a quadratic number of child entries
- where: packages/svg/src/unpackFiles.ts:57 (treeBounds)
- scenario: Drop an SVG exported from a vector editor with thousands of paths in a single layer group. Adding the next child spreads every preceding child into a new array, blocking synchronous placement on work quadratic in the number of paths. A child can be appended to the parent's existing array.
- evidence: read
- severity: medium
- size: line
- cause: repeated sibling array copying
- confidence: sure

## A failed resolved outline face can pass SVG warm-up without a diagnostic
- where: packages/svg/src/warm.ts:100 (loadOutlinesOf)
- scenario: Export outlined text requesting a bold variant from a custom family registered only at regular weight. Its regular atlas loads and font resolution chooses the regular variant, but that variant's registered outline loader fails. loadTextOutlines settles the failed load. warmSvg then checks the exact requested bold slot, which has no registration, and resolves without reporting the failure of the selected regular outlines.
- evidence: read
- severity: medium
- size: function
- cause: outline status checked on requested variant only
- confidence: sure

## Zero kerning loses its effect without an import warning
- where: packages/svg/src/unreadProperties.ts:54 (UNREAD_INHERITED)
- scenario: SVG text with kerning="0" and a font that kerns the pair AV explicitly asks for zero extra kerning adjustment in place of automatic font kerning. The SVG import uses its ordinary text spacing and the isZero exception suppresses the unsupported-property warning.
- evidence: read
- severity: low
- size: line
- cause: zero kerning treated as automatic kerning
- confidence: likely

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
