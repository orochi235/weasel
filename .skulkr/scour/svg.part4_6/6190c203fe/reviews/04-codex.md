## A use inside inert definitions can be mistaken for a reference cycle
- where: packages/svg/src/use.ts:66 (parseUse)
- scenario: A group named tile contains a rectangle and a defs element with a use named alias whose href is #tile. A visible use of #alias should draw the rectangle because the copied group's defs are skipped. The parser rejects alias's reference because tile physically contains alias.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: DOM containment treated as active instance ancestry
- confidence: sure

## Symbol children resolve percentages against the outer SVG instead of the instance viewport
- where: packages/svg/src/use.ts:101 (drawSymbol)
- scenario: In a 200 by 200 SVG, instantiate a symbol with no viewBox using a use with width and height of 40. A rectangle in the symbol with width and height of 50% should be 20 by 20. The symbol is drawn as a transform and style scope without a viewport, so the length reader walks past it to the outer SVG and returns 100 by 100.
- evidence: read
- severity: medium
- fix: packages/svg/src/lengths.ts, packages/svg/src/useInstances.ts
- size: design
- cause: symbol instances lack viewport dimensions
- confidence: sure

## Hidden SVG layers can shrink and displace visible art on drop
- where: packages/svg/src/unpackFiles.ts:55 (treeBounds)
- scenario: Drop an SVG with a visible 100 by 100 rectangle and a distant display-none layer kept for later editing. Fit and centering include the hidden layer's pose and its descendants, so the visible rectangle can arrive tiny and far from the drop point. The hidden nodes should be retained without contributing to the visible fit.
- evidence: read
- severity: medium
- fix: packages/svg/src/draftWalk.ts
- size: function
- cause: fit bounds include hidden subtrees and their contribution to group bounds
- confidence: sure

## Fitting a flat SVG group copies its child list once per child
- where: packages/svg/src/unpackFiles.ts:57 (treeBounds)
- scenario: Drop an SVG map or illustration with 20,000 paths under one group. Building the bounds index copies almost 200 million child references before computing a box, causing a long synchronous stall for a file whose children can be indexed in one pass.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: quadratic sibling-array reconstruction
- confidence: sure

## A to-animation of an omitted rectangle radius loses the base radius
- where: packages/svg/src/underlyingValue.ts:40 (ownValueOf)
- scenario: A 30 by 20 rectangle without corner radius attributes has an animate child with attributeName="rx", to="5", and dur="1s". Its ordinary square corners supply a zero starting radius. The underlying lookup returns null because rx is absent from INITIAL, so passValues rejects the animation. For a rectangle that specifies just ry, the same omission instead loses the radius that static geometry obtains from ry.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: radius lookup omits the shape's automatic fallback
- confidence: sure

## Explicit zero SVG kerning suppresses a loss warning
- where: packages/svg/src/unreadProperties.ts:54 (UNREAD_INHERITED)
- scenario: Import legacy SVG text with kerning="0" and a font with a kerned AV pair. Zero requests zero extra kerning instead of automatic font kerning. The reader keeps the font's ordinary spacing and the zero exception suppresses the warning for the changed spacing.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: zero kerning treated as equivalent to automatic kerning
- confidence: likely

## Inert descendants consume the use expansion budget on every copy
- where: packages/svg/src/use.ts:115 (spend)
- scenario: A reusable symbol contains a visible rectangle and a defs block with several hundred gradient stops from a design export. Repeating it a few hundred times makes the reader report that over 100,000 elements would be drawn and drop the remaining uses, even though the defs block is skipped on every copy and the visible drawing contains only a few hundred rectangles.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: budget counts the full DOM subtree including inert content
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

<!-- done: 7 findings, files read: 10 -->
