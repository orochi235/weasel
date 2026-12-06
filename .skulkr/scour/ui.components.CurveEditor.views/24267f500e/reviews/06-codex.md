## An accepted empty-space edit bubbles to the parent pointer handler
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:123 (onSvgPointerDown)
- scenario: Embed a point plotter configured for click-empty inside a surface with a pointer-down handler. Click empty plot space to add a point. The plot accepts the press and inserts the point, but the enclosing surface also receives the press and can begin its own interaction. A press on an existing anchor stops at the editor.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: propagation guarded by hit-test claim instead of accepted press
- confidence: sure

## A claimed drag can use its first preview as the undo and cancel baseline
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)
- scenario: A controlled FunctionLayer consumer writes onInput back synchronously with flushSync. Press an existing anchor, which publishes a state with activeIndex set, then drag and cancel. The snapshot taken after dispatchPress already contains the active anchor, so cancel restores that preview and leaves the anchor active. Undo after a completed drag likewise restores the active state instead of the pre-press state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: post-preview snapshot on the claimed gesture path
- confidence: sure

## The editor handles undo keys already consumed by a child
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:135 (onSvgKeyDown)
- scenario: Put a focusable text editor in an SVG foreignObject child. Have it prevent default on Ctrl+Z and perform its own undo. With curve history populated, the bubbling key also undoes the plot because the history shortcut is handled without checking defaultPrevented.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: history shortcut ignores a consumed event
- confidence: sure

## An unchanged one-shot edit can leave an input preview open
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:98 (settleEdit)
- scenario: A CustomLayer handles a key by committing a freshly allocated state equal to the current state, for example when a step is clamped at its limit. Dispatch already calls onInput, but settleEdit silently discards the equal result. A caller that opens a transaction on onInput gets neither onChange nor onCancel to close it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: equality check after publishing the preview
- confidence: sure

## Removing the active layer leaves its drag open until another input event
- where: packages/ui/src/components/CurveEditor/CustomLayer.tsx:44 (CustomLayer)
- scenario: Keep the plot mounted and remove a layer from its own onInput callback after a drag preview. Cleanup only unregisters the layer. The drag keeps its document and window listeners, the plot remains busy, and onCancel and preview restoration wait for a later pointer event, Escape, or blur. Removing a layer should end its edit when it unmounts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/useLayerGesture.ts
- size: function
- cause: registration cleanup does not cancel the active session
- confidence: sure

## Changing the bevel-width control can move the seam past a spline anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:135 (seamBounds)
- scenario: In RimContour at the initial seam x of 0.25, drag the last bevel interior anchor to about 0.249 and the first spline interior anchor to about 0.251. Both layers permit those positions. The seam bounds then become roughly [0.259, 0.241]. Changing the width slider forces x to the lower bound, placing the spline's first point to the right of its next point and breaking the ordered contour.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the demo's seam clearance can exceed the gap between editable anchors
- confidence: sure

## The seam jumps sideways when dragging from the edge of its grip
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:114 (createPartitionLayer)
- scenario: At the default width, press four pixels to the right of the seam center, inside the visible grip, and move straight down. The first move shifts the seam right by four pixels and stretches both curves even though the pointer's x is unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute pointer x used without the initial grab offset
- confidence: sure

## The point plotter controls can collapse an axis and hide every point
- where: packages/ui/src/components/CurveEditor/CurveEditor.pointPlotter.stories.tsx:27 (Interactive)
- scenario: In the default PointPlotter story set xMax to 0 while xMin is 0. The story passes [0, 0] to the plot, so drawing divides by a zero x span and the points disappear. The number controls should keep a usable range or indicate the invalid setting.
- evidence: read
- severity: low
- fix:
- size: function
- cause: independently editable axis bounds forwarded without checking span
- confidence: sure

## Clicking outside the drawn plot can add a point at its edge
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:121 (onSvgPointerDown)
- scenario: Give a 400 × 200 click-empty point plotter a CSS size of 400 × 400. The SVG centers the 400 × 200 plot inside its viewport. Click the blank area above the plot. Plot2D maps the press to a negative plot y, but the editor still offers it as an empty-space press and the function layer clamps it into a point on the top edge.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: empty-space press routing ignores plot bounds
- confidence: likely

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

<!-- done: 9 findings, files read: 12 -->
