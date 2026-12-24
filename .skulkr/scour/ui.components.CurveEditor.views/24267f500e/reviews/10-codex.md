## The bevel width control offers values the story cannot initialize
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:247 (RimContour)
- scenario: Set the initial bevel width slider to 0.75. The demo remounts but initializes its seam at 0.49 because the fixed spline anchor at 0.5 sets the upper bound. The control still displays 0.75. The lower end is similarly dead below 0.11. The offered range should match the reachable initial widths, or the initial anchor layout should accommodate the chosen width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider bounds differ from initializer bounds
- confidence: sure

## Read-only presses can commit edits through layer callbacks
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:102 (LayeredCurveEditor)
- scenario: Set readOnly and readOnlyPresses on a plot containing a FunctionLayer whose onInput writes to React state. Drag an anchor or use its arrow keys. The plot passes the event through, and CustomLayer opens an unguarded edit and calls onInput and onChange. The anchor moves in the owner’s state even though the read-only option is meant to permit selection while declining edits.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/CustomLayer.tsx, packages/ui/src/components/CurveEditor/layerHost.ts, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx, packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
- size: design
- cause: selection and mutation use the same unguarded edit path
- confidence: sure

## A read-only drag survives disabling the plot
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:132 (LayeredCurveEditor)
- scenario: Begin a drag with readOnly and readOnlyPresses enabled, then disable the plot or turn readOnlyPresses off while the pointer is held. The cancellation effect only tracks hold.refuses, which was already true. The existing gesture can keep accepting moves after the plot stops allowing presses.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation tracks the hold flag instead of the press permission transition
- confidence: sure

## Keyboard context menus can delete a point on the wrong layer
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:170 (onSvgContextMenu)
- scenario: Stack two editable FunctionLayers with interior anchors at the same coordinates. Tab to the lower anchor and press Shift+F10. The editor computes the focused mark's center, then uses the same top-down geometric dispatch as a mouse press. The upper anchor can be deleted even though the lower anchor invoked the menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: keyboard dispatch loses the focused layer identity
- confidence: sure

## The single-curve drag draws a draft over the caller's controlled preview
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)
- scenario: Set onInput to round dragged points to tenths, and drag an anchor to x=0.46. The owner writes x=0.5. The editor keeps drawing x=0.46 from held.state until release, when the anchor jumps to x=0.5. The edit callback convention assigns preview ownership to the caller when onInput is provided. The same whole-list draft also masks changes the caller makes to untouched anchors during the drag.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture state doubles as rendered controlled state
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
<!-- done: 5 findings, files read: 12 -->
