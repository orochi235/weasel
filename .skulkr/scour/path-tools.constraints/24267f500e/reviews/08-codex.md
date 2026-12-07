## Explicitly undefined comb options erase the drawing defaults
- where: packages/path-tools/src/comb/comb.ts:27 (combCommands)
- scenario: A caller forwards `{ scale: settings.scale, color: settings.color }` while both optional settings are undefined. The spread erases the defaults, so curved teeth multiply curvature by undefined and produce NaN tips, and the solid paint has no color. The documented scale and color should apply.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: object spread overwrites defaults with undefined
- confidence: sure

## An infinite comb sample count stalls path edit
- where: packages/path-tools/src/comb/comb.ts:30 (combCommands)
- scenario: A consumer computes samples per segment from an interval that can be zero and forwards the resulting Infinity. With a curved segment visible, geom's sample count remains Infinity and its synchronous tooth loop keeps allocating. The overlay should fall back to a finite count.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/curvature.ts
- size: line
- cause: sample count accepts nonfinite values
- confidence: sure

## Reversing the selection order adds a duplicate constraint
- where: packages/path-tools/src/constraints/anchorConstraints.ts:109 (sameConstraint)
- scenario: Add Horizontal after selecting A then B. Clear the selection and select B then A. Horizontal is enabled and stores a second constraint even though both impose the same equality. The action should be disabled for this no-op, and deleting the one existing constraint should release the pair.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: structural equality treats symmetric anchor pairs as ordered
- confidence: sure

## Stale anchor selection can throw when adding a length constraint
- where: packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)
- scenario: A consumer leaves anchors 1 and 2 selected while replacing the edited three-anchor polygon with a two-anchor path under the same node ID. Evaluating the Length variant with no explicit length dereferences `points[2].x` and throws before the action is invoked. The variant should reject the missing anchor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pair indices are dereferenced before validating against the current path
- confidence: sure

## Adding a local constraint can break a holding cross-node link
- where: packages/path-tools/src/constraints/anchorConstraints.ts:154 (constraintCommand)
- scenario: A triangle anchor is coincident with an anchor on another node. Add Horizontal to that triangle anchor and another triangle anchor at a different height. The local solver moves the two triangle anchors, and the raw store writes only the triangle. The linked anchor stays behind and the previously satisfied link breaks, although solving the two nodes together can satisfy both constraints.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/constraintLinks.ts
- size: design
- cause: constraint commands store a single-node solve outside the linked edit pipeline
- confidence: sure

## Spiro control-point constraints are solved against the rendered curve's anchor indices
- where: packages/path-tools/src/constraints/anchorConstraints.ts:116 (withAdded)
- scenario: With Spiro and Constraints installed, choose endpoints of a curved control-path segment whose solved Spiro curve inserts intermediate anchors. Horizontal records the selected control-point indices, then the solve uses those indices in the rendered polygon. It can move a generated curve anchor while the two points the user selected remain at different heights.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintsExtension.ts, packages/path-tools/src/constraints/pathConstraints.ts
- size: design
- cause: authoring and solving use different anchor index spaces
- confidence: sure

## A length mark can make a horizontal mark on the same segment unselectable
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)
- scenario: Set Horizontal and then Length on the same segment. The H and the dimension bar both have the same hit center, so even clicking the visible vertical strokes of the H picks Length. The user should be able to select and delete Horizontal alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: co-located centers with ties always awarded to the last constraint
- confidence: sure

## Clicking the visible ends of a pin can miss the constraint
- where: packages/path-tools/src/constraints/constraintGlyphs.ts:73 (markCenters)
- scenario: Click the end of a fixed anchor's pin cap. It is 17 pixels from the anchor and 7 pixels to the side, while the pick center sits 11 pixels from the anchor. The painted cap end is approximately 9.2 pixels from that center, so it misses the normal 8-pixel hit radius. A click directly on the pin should select it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pick center excludes part of the painted glyph from the hit radius
- confidence: sure

## Broken-link marks retain pre-scroll coordinates
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:73 (linkMarksLayer)
- scenario: Draw a broken link between two editable paths in one scrollable frame, then scroll the frame without changing the document. A fresh link read would compose the anchors through the scrolled frame, but the scene version is unchanged, so the overlay keeps the cached glyph and line at the old coordinates.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world-space cache ignores scroll changes
- confidence: sure

## Path-effect action params advertise settings the invokers ignore
- where: packages/path-tools/src/actionParamSchema.ts:27 (PathEffectParams)
- scenario: Typed tuning accepts `roughen: { foundHidden: [0] }`, although creation computes its own source bookkeeping. It also accepts `editPathEffect: { hideSources: false }`; when used on an existing effect that hides its sources, the edit ignores the field and leaves the sources hidden. The schema should describe the settings each invoker actually applies.
- evidence: read
- severity: low
- fix:
- size: function
- cause: action param types copy persistent effect fields wholesale
- confidence: sure

## Anchor selection commands stay enabled after the edited polygon becomes unavailable
- where: packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)
- scenario: While a node remains selected in path edit, a consumer replaces its polygon with a non-path shape under the same ID. The selection commands still report enabled because the edit ID remains active. Invoking Select every Nth anchor then silently does nothing because the editable polygon read returns null. The enable check should require the same editable polygon as the invoker.
- evidence: read
- severity: low
- fix:
- size: function
- cause: enable check uses edit identity alone
- confidence: sure

## A finite bridge tension can generate nonfinite control points
- where: packages/path-tools/src/bridge/bridge.ts:31 (bridgeTensionOf)
- scenario: Configure a Bridge binding with tension `1e308` and bridge endpoints 10 units apart. Both actions accept that finite value, but the handle length is `10 * 1e308`, which overflows. The command should reject or bound an input that cannot produce valid path coordinates before committing the bridge.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/joinAnchors.ts
- size: function
- cause: validation checks tension alone and misses overflow in the derived handle length
- confidence: sure

## Files read
packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 12 findings, files read: 7 -->
