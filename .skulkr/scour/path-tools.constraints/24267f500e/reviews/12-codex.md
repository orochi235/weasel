## Broken links from the same anchor pile their glyphs on top of each other
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:55 (constraintLinkMarks)
- scenario: Link one anchor onto two different paths, then move the target paths so both links fail. Each glyph is laid out in a fresh call with a single constraint, so links with the same anchor layout draw their On path glyph in the same slot. Both failures should have distinct marks, as multiple constraints on one anchor do in path edit.
- evidence: read
- severity: low
- fix: packages/path-tools/src/constraints/constraintMarkLayout.ts
- size: design
- cause: mark placement state resets for each link
- confidence: likely

## Broken-link marks drift off paths in the same parallax plane
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:94 (linkMarksLayer)
- scenario: Link two nodes in one parallax layer, break the link, and pan the camera. Link creation omits the projection for an identity plane-to-plane map, so brokenConstraintLink omits referenceNode and the overlay uses the root camera mapping. The marks and dash should follow the layer's parallax mapping even when both endpoints share it.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: line
- cause: reference plane inferred from the presence of a relative projection
- confidence: sure

## On Path cannot target a one-anchor cubic loop through anchor selection
- where: packages/path-tools/src/constraints/anchorConstraints.ts:86 (constraintsForAnchors)
- scenario: Draw a closed cubic that returns to its starting anchor and add another subpath. Select an anchor from the other subpath and the loop anchor. The two-anchor selection disables On path, and the selection set cannot select the loop anchor twice. The geometry layer supports the loop as a segment whose start and end are the same anchor, so the command should accept that selection.
- evidence: read
- severity: low
- size: function
- cause: selection arity assumes distinct segment endpoints
- confidence: sure

## Typed path-effect edits accept settings the chosen effect ignores
- where: packages/path-tools/src/actionParamSchema.ts:36 (EditPathEffectParams)
- scenario: Invoke editPathEffect on a selected roughen effect with { kind: 'roughen', ridges: 4 }, for example after switching an inspector from Zigzag to Roughen. The object type accepts it and the action is enabled, but the roughen settings reader drops ridges and the edit does nothing. A kind-specific edit should reject fields belonging only to another effect while retaining kindless edits.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/settingsForm.ts
- size: design
- cause: intersection combines fields before assigning the effect kind
- confidence: sure

## An unset comb color override bypasses the canvas theme
- where: packages/path-tools/src/comb/comb.ts:62 (createCombExtension)
- scenario: Provide a preset options callback that returns { color: customColor }, where customColor is undefined until the user chooses a color. That field overwrites the resolved canvas token, and combCommands draws its static fallback even on a canvas with a custom comb theme. An unset color should resolve through the canvas theme just like an omitted color.
- evidence: read
- severity: low
- size: line
- cause: optional override spread after theme resolution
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

<!-- done: 5 findings, files read: 8 -->
