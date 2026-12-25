## Constrain anchors accepts a length for kinds that discard it
- where: packages/path-tools/src/constraints/anchorConstraints.ts:48 (ConstrainAnchorsParams)
- scenario: A typed tune or action invocation passes `{ kind: 'horizontal', length: 40 }` for two selected anchors. It adds a horizontal constraint and silently discards the requested length. Only the length variant should accept that field.
- evidence: read
- severity: low
- fix: packages/path-tools/src/actionParamSchema.ts
- size: design
- cause: shared optional field across constraint kinds
- confidence: sure

## Bridge anchors rejects coincident endpoints even when it would add no handles
- where: packages/path-tools/src/bridge/bridge.ts:57 (dropsBridgeHandles)
- scenario: In a spiro path with two open subpaths whose endpoints meet, select those endpoints and invoke Bridge anchors with its default tension. The representation gate disables the command. The join geometry would merge the endpoints without generating any handles, just as it does with tension zero.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: handle-loss gate checks tension alone
- confidence: sure

## Broken links within a parallax plane are drawn in the root plane
- where: packages/path-tools/src/constraints/constraintLinkMarks.ts:94 (linkMarksLayer)
- scenario: Link two paths on the same parallax layer, then move one so the link breaks. The identical plane maps produce no link projection, so brokenConstraintLink omits referenceNode. On a camera where the layer has a nonidentity parallax map, the glyph and dashed line now appear displaced from the rendered anchors.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/constraints/constraintLinks.ts
- size: line
- cause: reference-plane identity inferred from relative projection
- confidence: sure

## Effect edits accept settings the named effect cannot use
- where: packages/path-tools/src/actionParamSchema.ts:36 (EditPathEffectParams)
- scenario: With a zigzag effect selected, an invocation using `{ kind: 'zigzag', size: 12, steps: 5 }` typechecks. It changes the zigzag size and silently drops `steps`, which only the tween settings reader handles. When a kind is specified, its type should restrict the accepted settings to that kind.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pathEffects/settingsForm.ts
- size: design
- cause: intersected settings decoupled from the effect discriminator
- confidence: sure

## An unset comb color can bypass the canvas theme
- where: packages/path-tools/src/comb/comb.ts:62 (createCombExtension)
- scenario: A consumer returns current comb options as `{ scale, color: optionalColor }` where the color is unset and the canvas supplies a custom comb theme token. The undefined property overwrites the resolved theme color, so combCommands falls back to its hardcoded color. Omitting the color property uses the theme.
- evidence: read
- severity: low
- fix:
- size: line
- cause: option spread overwrites the resolved theme color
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
