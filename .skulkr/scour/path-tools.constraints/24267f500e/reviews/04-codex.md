## Explicitly undefined comb options erase drawing defaults
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: Pass `{ scale: settings.scale }` with an unset optional scale on a curved path → the spread overwrites 2000 with undefined and the tooth tip coordinates become NaN. An explicitly undefined color likewise reaches the solid paint instead of using the documented default.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spread applies undefined over defaults
- confidence: sure

## An infinite sample count hangs curvature-comb drawing
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: Return `{ samplesPerSegment: Infinity }` from the extension options callback with the comb visible on a curve → geom rounds Infinity to Infinity and its sampling loop keeps allocating teeth. The draw should use a finite sample count.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unchecked sample count passed to sampling loop
- confidence: sure

## Reversing selection order adds a duplicate geometric constraint
- where: packages/path-tools/src/constraints/anchorConstraints.ts:117 (withAdded)
- scenario: Apply Horizontal to anchors 0 then 1, then select the same anchors in reverse order and apply Horizontal again → [1, 0] passes the duplicate filter against [0, 1], so an equivalent constraint adds an undo step and a second mark. Deleting one mark leaves the other constraint in force.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order-sensitive equality for symmetric constraints
- confidence: sure

## Visible portions of constraint glyphs fall outside their hit targets
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:208 (constraintMarkAt)
- scenario: Click the upper end of a Length mark's end tick at 8 px along and 3 px perpendicular to the center → the tick is painted there but its distance from the center exceeds the extension's 8 px hit radius. The outer ends of a Fixed mark's top bar similarly fall outside the center-based hit target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: hit test uses glyph centers only
- confidence: sure

## The action schema omits parameters accepted by Remove Pin and Average Anchors
- where: packages/path-tools/src/actionParamSchema.ts:74 (ActionParamSchema)
- scenario: A typed caller triggers `pin.removePin` with the hit returned by a pin affordance or `averageAnchors` with `{ axis: 'x' }` → routing maps the unregistered IDs to NoParams and rejects the arguments, even though both invokers read and act on them.
- evidence: read
- severity: low
- fix:
- size: line
- cause: parameterized action IDs missing from the schema
- confidence: sure

## Bridge Anchors accepts Spiro ends but loses the bridge tension
- where: packages/path-tools/src/bridge/bridge.ts:81 (bridgeAnchorsAction)
- scenario: With the Spiro representation installed, select the two ends of an open Spiro curve and bridge them. Tension 0 and tension 1 produce the same stored Spiro geometry. The bridge adds Bézier handles to the control polygon, then Spiro reconstructs its curve from the control points and their kinds, discarding those handles. The action should apply its advertised tension or be unavailable for this representation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bridge writes handles the representation cannot store
- confidence: sure

## Length constraint creation throws on a stale anchor index
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: Open a four-anchor path with anchors 0 and 3 selected, then replace its geometry with a three-anchor path under the same node ID. The selection can still contain 3. Evaluating the default Length variant dereferences points[3].x during its enabled check and throws instead of disabling the variant.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selected indices are used without checking current geometry
- confidence: sure

## Co-located constraint glyphs make earlier constraints unselectable
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Apply Horizontal and then Length to the same two anchors. Both marks share the same center and every click in their hit target chooses Length because ties always go to the later item. Clicking the Horizontal glyph cannot select it for deletion while Length remains.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: identical marker positions with unconditional tie replacement
- confidence: sure

## Broken-link marks stay at stale coordinates after a container scrolls
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:74 (linkMarksLayer)
- scenario: Draw a broken link whose endpoint is a path child of a scrollable container, then scroll the container. The path moves on screen, but the cached world-space endpoints stay put because scrolling changes the frame used by shownNodeOf without changing Scene.getVersion(). An already visible mark should follow the endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cache key omits scrolled frames
- confidence: sure

## Anchor selection commands stay enabled when the open path cannot be read
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)
- scenario: Leave a path selected in path edit and make its enclosing transform singular. The edit ID still exists, while the core dep returns no editable path because the frame cannot invert. Invert Anchor Selection still reports enabled and consumes its shortcut, then the invoker finds no anchor set and does nothing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enabled checks edit ID without checking the editable path
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 10 findings, files read: 7 -->
