## Turning off read-only presses leaves a drag running
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:130 (LayeredCurveEditor)
- scenario: Start a key drag with readOnly and readOnlyPresses enabled, then turn readOnlyPresses off while the pointer is down. The cancellation effect only observes hold.refuses, which was already true. The current drag continues to deliver moves and a release even though the editor now refuses layer input.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: cancellation tracks only the hold flag
- confidence: sure

## A context menu already handled by a child can still delete an anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:154 (onSvgContextMenu)
- scenario: A consumer renders an anchor with its own context-menu handler that calls preventDefault to display a menu. The event bubbles to the SVG and the editor still cancels a drag or geometrically dispatches the context menu, which can delete the point under the custom menu.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing defaultPrevented check
- confidence: sure

## Keyboard context menus can act on a different layer than the focused mark
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:159 (onSvgContextMenu)
- scenario: Put a deletable interior anchor directly over another layer's interior anchor, tab to the lower anchor, then press Shift+F10. menuPoint obtains the focused anchor's center, but dispatchContextMenu starts its hit test at the top of the stack and deletes the upper anchor. A keyboard command should address the focused anchor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: keyboard target reduced to geometric coordinates
- confidence: sure

## Replacing a function layer's interaction rules leaves the old rules active for the drag
- where: packages/ui/src/components/CurveEditor/CustomLayer.tsx:55 (CustomLayer)
- scenario: Start dragging a free endpoint, then change endpoints to pinned-both or set interactive to false while the pointer remains down. The group renders with the new layer, but the editor still runs the gesture closed over the old layer's rules. Further movement can change the endpoint after it became pinned or the layer stopped displaying handles.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/FunctionLayer.tsx, packages/ui/src/components/CurveEditor/createFunctionLayer.tsx, packages/ui/src/components/CurveEditor/useLayerGesture.ts
- size: design
- cause: running gesture retains superseded rules
- confidence: sure

## The rim contour's initial width slider silently clamps most of its range
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:156 (RimContourDemo)
- scenario: Set Initial bevel width to 0.75 in Controls. The plot remounts at 0.49 because the fixed spline's nearest interior anchor is 0.5 and the seam must stay a sliver away. The slider displays 0.75 and advertises values up to 0.95 as initial bevel widths. Its available values should match the widths the demo can initialize.
- evidence: read
- severity: low
- fix:
- size: line
- cause: control bounds disagree with initial seam bounds
- confidence: sure

## The function constraint story preserves vertical segments when switched on
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:35 (Interactive)
- scenario: In TwoDimPath, switch to click-empty and add two different points against the same vertical edge, then enable the function constraint. Sorting by x preserves both equal x coordinates, and the visible curve still has a vertical segment where a function should have only one y for each x. The story must supply points that satisfy the strict constraint when enabling it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nondecreasing sort does not enforce strict x order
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
<!-- done: 6 findings, files read: 12 -->
