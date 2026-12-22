## Disabling a read-only editor leaves its admitted drag running
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:130 (LayeredCurveEditor)
- scenario: Start a drag on a layer with readOnly and readOnlyPresses, then set disabled while the pointer is held. New presses are refused, but hold.refuses was already true and the cancellation effect does not run again. The ongoing drag still delivers moves and can commit through CustomLayer after the editor becomes disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation tracks edit refusal instead of gesture admission
- confidence: sure

## The single-curve drag keeps drawing and constraining against stale points
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)
- scenario: Drag an interior anchor in a controlled 1D curve. While the drag is open, the owner moves the adjacent anchor inward and writes the new list. The editor keeps giving the function layer held.state, so the adjacent anchor keeps drawing in its old place and the next drag frame can move the held anchor past the neighbor in the owner's list. The point edit merges the held anchor into that list, preserving the neighbor's new position but breaking x ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: whole-list gesture preview masks live owner data
- confidence: sure

## The story's interpolation control accepts choices the editor overrides
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:67 (Interactive story controls)
- scenario: Set Constrain to function in EasingCurve, then choose Linear in the Interpolation control. The curve stays monotone because interpolationFor forces monotone in this mode. The enabled control displays Linear even though the plot has no way to use that choice while constrained.
- evidence: read
- severity: low
- fix:
- size: line
- cause: control visibility ignores the constraint that overrides its value
- confidence: sure

## The derivative story draws a nonzero slope at a stationary peak
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:21 (numericalDerivative)
- scenario: Open FunctionPlusDerivative with its default anchors. At x=0.55 the monotone function turns from increasing to decreasing at y=0.85, giving it zero tangent there. The derivative layer uses the secant between x=0.25 and x=0.8, giving slope about 0.182 and drawing y about 0.545 on the story's scale instead of the zero line at y=0.5.
- evidence: read
- severity: low
- fix:
- size: function
- cause: neighbor secants substitute for slopes of the displayed interpolant
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/CurveEditor.module.css
packages/ui/src/components/CurveEditor/CurveEditor.pointPlotter.stories.tsx
packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx
packages/ui/src/components/CurveEditor/CurveEditor.tsx
packages/ui/src/components/CurveEditor/CurveFill.tsx
packages/ui/src/components/CurveEditor/CustomLayer.tsx
packages/ui/src/components/CurveEditor/Diamond.tsx
packages/ui/src/components/CurveEditor/FunctionLayer.tsx
packages/ui/src/components/CurveEditor/KeyframeLayer.tsx
packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.module.css
packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx
packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx

<!-- done: 4 findings, files read: 12 -->
