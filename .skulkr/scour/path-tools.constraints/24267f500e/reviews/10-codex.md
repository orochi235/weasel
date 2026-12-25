## Broken links between paths on the same parallax plane draw in the camera plane
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:93 (linkMarksLayer)
- scenario: Link two anchors on the same fixed-background layer, pan the camera, and move one path to break the link. The same-plane link stores no projections, so its broken-link record has no referenceNode. The layer draws the glyph and dashed line through the camera's ordinary world transform, offset from the actual paths. Both marks should follow the background plane.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: line
- cause: reference plane inferred from whether a coordinate conversion was needed
- confidence: sure

## Edit-path-effect params accept settings the named effect ignores
- where: packages/path-tools/src/actionParamSchema.ts:37 (EditPathEffectParams)
- scenario: Bind editPathEffect with { kind: 'textAlong', spacing: 20 } for selected text on a path. The binding type accepts the repeat-along spacing field, but the text effect reads no such setting. An explicitly named textAlong variant should reject spacing at compile time.
- evidence: read
- severity: low
- size: design
- cause: effect selector independent of the intersected settings
- confidence: sure

## A broken on-path link points to an invented segment when its segment is missing
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:31 (wanted)
- scenario: Use the nonadjacent square corners in the existing constraintLinkMarks.test.ts case named “finds a link across two anchors no segment joins,” then draw its marks. The broken-link record correctly has no drawn segment for those corners, but the overlay still computes a cubic between them and emits a dashed line toward it. The conflict can be marked at the held anchor, but there is no segment to point to.
- evidence: read
- severity: low
- size: function
- cause: target calculation ignores segment topology
- confidence: sure

## An unset comb color can override the theme
- where: packages/path-tools/src/comb/comb.ts:62 (createCombExtension)
- scenario: Pass createCurvatureCombPreset a settings reader that returns { color: customColor } with customColor typed string | undefined. Clearing the custom color makes the comb use its hard-coded orange fallback even when the theme supplies a different comb color. The cleared override should restore the theme color.
- evidence: read
- severity: low
- size: line
- cause: optional override spread after theme resolution
- confidence: sure

## Clearing the broken-link color override leaves the stroke color undefined
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:88 (linkMarksLayer)
- scenario: Install createConstraintLinkMarks({ conflictStroke: configuredColor }) with configuredColor typed string | undefined and no saved custom color. Both draw commands receive undefined as their solid paint color because the optional style overwrites the theme color. An unset override should use the theme conflict color.
- evidence: read
- severity: low
- size: line
- cause: optional override spread after theme resolution
- confidence: sure

## Constraint params accept a length for kinds that discard it
- where: packages/path-tools/src/constraints/anchorConstraints.ts:48 (ConstrainAnchorsParams)
- scenario: Bind constrainAnchors with { kind: 'horizontal', length: 50 } on two selected anchors. The binding type accepts the length, but the resulting horizontal constraint has no length and does not hold the pair 50 units apart. Only the length variant should accept that field.
- evidence: read
- severity: low
- size: design
- cause: length field available on every kind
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

<!-- done: 6 findings, files read: 8 -->
