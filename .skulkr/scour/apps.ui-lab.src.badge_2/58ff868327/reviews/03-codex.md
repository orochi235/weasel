## Shift-drag locks an anchor when the sampled tangent is zero
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:127 (normalAxisAt)
- scenario: On the interpolating spline, set the first two radii to zero and the second anchor's weight to zero. That makes the first cubic segment identically zero because both of its weighted second derivatives are zero. Shift-drag the overlapping dots at the origin. The hit test picks the second anchor, and the first two curve samples are identical, so every pointer position projects back to the origin. A degenerate normal should fall back to a usable direction or ordinary dragging.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: function
- cause: degenerate tangent yields a zero direction vector
- confidence: sure

## Spline snapping can violate the minimum anchor separation
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:134 (withInsertedAnchor)
- scenario: Change the count to four so the inner anchors sit at 1/3 and 2/3. Alt-click immediately after the 1/3 anchor. The insertion lower bound of 0.343333… rounds down to 0.343, leaving less than the promised 0.01 gap. The same clamp-then-round sequence in heldS lets the second interior anchor drag or key left to 0.338, less than the promised 0.005 from 1/3.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineGeometry.ts
- size: function
- cause: snapping runs after the bounds check
- confidence: sure

## Interior anchor drag increases radius again after crossing the origin
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:73 (pointToPolar)
- scenario: Drag an interior octant anchor inward through the origin, then continue 30 viewBox units west of it. The angle clamps to the start of the sector but the radius grows back to 30, so the dot reappears to the east of the origin as the pointer moves west. A point behind the entire sector should clamp to the origin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: radius measured before clamping the pointer to the sector
- confidence: sure

## The Puffs width slider exposes values the renderer always treats as six
- where: apps/ui-lab/src/badge/effectParams.ts:18 (EFFECT_PARAMS.puffs)
- scenario: Add Puffs and decrease Bump width from six to five or four. The panel saves and exports each value, but Puffs.tsx uses a hard minimum of six when computing the bump count. The slider should start at the effective minimum.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider minimum below renderer minimum
- confidence: sure

## Bites and Scallops spacing sliders accept settings that have no effect
- where: apps/ui-lab/src/badge/effectParams.ts:24 (EFFECT_PARAMS.bites and EFFECT_PARAMS.scallops)
- scenario: Add Bites at its default radius of three and decrease spacing from 6.5 to two, or add Scallops at its default radius of four and decrease spacing from nine to four. The panel changes and exports the spacing, but the renderers use a minimum of twice the radius plus 0.5. The sliders should expose the effective bounds or show when the selected spacing is overridden. The same mismatch occurs in the Postage and Scalloped panels.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/shapeParams.ts
- size: design
- cause: static spacing bounds omit the radius constraint
- confidence: sure

## Shape default snippets give the same paste instructions for incompatible formats
- where: apps/ui-lab/src/badge/shapes/shapesConfig.ts:50 (shapeParamsSnippet)
- scenario: Change Square erosion to 0.4 and copy changed params. The snippet emits `erosion: 0.4,` and says it supplies new defaults for both the renderer's DEFAULTS and the lab's SHAPE_PARAMS. Pasting that line into SHAPE_PARAMS replaces a config field with a number and fails typechecking. The lab needs the first argument of `num(0.16, 0, 1, 0.02)` changed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: one source format described as valid at both destinations
- confidence: sure

## Copy changed params silently fails when clipboard access is denied
- where: apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx:54 (Gallery)
- scenario: Edit a shape on a browser that denies clipboard access and click Copy changed params. The textarea opens as it does on success, but the clipboard still holds its old contents and the gallery gives no failure feedback. The user should be told to copy from the textarea when the clipboard write fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipboard success result discarded
- confidence: sure

## Files read
apps/ui-lab/src/badge/compose/splineAnchors.ts
apps/ui-lab/src/badge/compose/splineGeometry.ts
apps/ui-lab/src/badge/compose/splineInput.ts
apps/ui-lab/src/badge/compose/splineKeys.ts
apps/ui-lab/src/badge/effectParams.ts
apps/ui-lab/src/badge/effects.ts
apps/ui-lab/src/badge/octants/Octants.module.css
apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
apps/ui-lab/src/badge/params.ts
apps/ui-lab/src/badge/shapeParams.ts
apps/ui-lab/src/badge/shapes/Shapes.module.css
apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx
apps/ui-lab/src/badge/shapes/shapesConfig.ts
<!-- done: 7 findings, files read: 13 -->
