## Editing an effect accepts settings its kind silently ignores
- where: packages/path-tools/src/actionParamSchema.ts:36 (EditPathEffectParams)
- scenario: Pass `{ kind: 'roughen', reverse: true }` to edit a selected Roughen effect, for example from a custom settings control. The params type accepts the request and the action is enabled, but the settings reader drops `reverse` because it only belongs to Tween. An explicit kind should restrict settings to those it can apply.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/settingsForm.ts
- size: design
- cause: the kind selector is independent of the effect-specific settings
- confidence: sure

## Broken links on one parallax plane draw in the camera's base plane
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:94 (linkMarksLayer)
- scenario: Link two anchors on the same parallax layer, then break the link with an edit and pan the view. Link creation stores no projection for identical planes. The broken link therefore has no referenceNode, and the layer draws its glyph and dash in the base plane. Both should follow the shared parallax plane.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: line
- cause: reference plane inferred from the presence of cross-plane projections
- confidence: sure

## A removed target segment still gets a dashed destination
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:30 (wanted)
- scenario: Draw a broken On Path link whose two target anchors still exist but no longer share a segment, as in the across-square case in constraintLinkMarks.test.ts. The overlay draws a dashed line toward an imagined cubic between those anchors. The conflict glyph should remain, with no dashed destination until a target segment exists.
- evidence: read
- severity: low
- size: function
- cause: target geometry is inferred from anchor existence alone
- confidence: sure

## The curvature comb disappears on curved Spiro paths
- where: packages/path-tools/src/comb/comb.ts:62 (createCombExtension)
- scenario: Install the Spiro and curvature comb presets together, open a curved Spiro path for editing, and enable the comb. The overlay passes the straight-sided Spiro control polygon as ctx.anchors, so curvatureComb skips all its segments. The comb should show the curvature of the rendered Spiro outline.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/pathEditingOverlayLayer.ts, packages/core/src/domains/paths/pathEditExtension.ts, packages/core/src/domains/paths/usePathEdit.ts
- size: design
- cause: the comb samples the editable control geometry
- confidence: sure

## Files read

packages/path-tools/src/actionParamSchema.ts
packages/path-tools/src/anchorSelect/anchorSelect.ts
packages/path-tools/src/bridge/bridge.ts
packages/path-tools/src/chromeColors.ts
packages/path-tools/src/comb/comb.ts
packages/path-tools/src/constraints/anchorConstraints.ts
packages/path-tools/src/constraints/constraintGlyphs.ts
packages/path-tools/src/constraints/constraintLinkMarks.ts

<!-- done: 4 findings, files read: 8 -->
