## Locked anchors take on the draggable hover fill
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:42 (.anchor:hover)
- scenario: Hover a locked anchor or an endpoint in the EasingCurve story → the hover selector wins over the pinned fill and colors the mark like an editable anchor. The immovable mark should keep its distinct pinned fill.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/CurveEditor.module.css
- size: line
- cause: hover selector includes immovable marks
- confidence: sure

## The interpolation control remains enabled while the function constraint overrides it
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:68 (meta.argTypes.interpolation)
- scenario: Turn on the function constraint in EasingCurve and switch interpolation from linear to Catmull–Rom → the control changes while the curve remains monotone. The story should expose the effective interpolation or make the control unavailable while it is overridden.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx
- size: line
- cause: the control omits the condition under which its option applies
- confidence: sure

## A rejected drag can report a value the consumer never accepted
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:146 (handleLayerCommit)
- scenario: Use the controlled rounding example with an anchor at y=0.5, drag to y=0.55 and release. The consumer rounds back to 0.5 and the editor draws 0.5, but the points edit sees a value equal to its last observed value and commits the raw 0.55 draft. The unchanged value should produce cancellation rather than a commit of 0.55.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/CurveEditor.tsx
- size: function
- cause: an unchanged controlled value is treated as an unacknowledged draft at commit
- confidence: sure

## Keyboard context menus hit the upper curve instead of the focused anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:166 (onSvgContextMenu)
- scenario: Stack two editable function layers with coincident interior anchors, Tab to the lower layer's anchor and press Shift+F10 → the focused mark supplies only a coordinate, so top-down hit testing deletes the upper anchor. A keyboard gesture aimed at the focused anchor should delete that anchor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: design
- cause: keyboard routing discards the focused mark's identity
- confidence: sure

## A handled child context menu can also delete a curve point
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:164 (onSvgContextMenu)
- scenario: Give a custom renderAnchor mark an onContextMenu that opens a menu and prevents default. Right-click it → the bubbling event still reaches layer dispatch and deletes the anchor under the menu. A child that handles the gesture should keep the editor from acting on it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: line
- cause: missing default-prevented check on context-menu dispatch
- confidence: sure

## Space can scroll the page during a keyframe drag
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:144 (onSvgKeyDown)
- scenario: Focus a keyframe mark in the Keyframes story and start dragging it. Press Space while holding the pointer → the busy guard skips the mark's selection command but leaves Space's browser default enabled, which can scroll the page during the drag. A refused edit key should have its default prevented.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: function
- cause: the busy guard only consumes arrows and history shortcuts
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
