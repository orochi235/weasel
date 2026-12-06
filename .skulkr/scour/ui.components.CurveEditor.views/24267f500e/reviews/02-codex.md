## A synchronous press preview becomes the baseline for cancel, commit, and undo
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)
- scenario: A controlled FunctionLayer uses flushSync to apply onInput, and the user clicks its curve to insert and releases without moving. The commit's previous state already includes the new point, and undo restores the insertion preview instead of removing the point. Escape before release likewise leaves the inserted point behind.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: claimed gestures resnapshot after publishing the press preview
- confidence: sure

## Held anchors can still advertise a grab or show the wrong disabled cursor
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:18 (held cursor rules)
- scenario: Disable a curve editor with a reason and hover a pinned endpoint. Its default cursor wins over the disabled not-allowed cursor. A read-only editor likewise shows not-allowed on a locked anchor instead of the held default cursor. The later two-class anchor selectors tie the held descendant selectors in specificity.
- evidence: read
- severity: low
- fix:
- size: line
- cause: held cursor rules lose equal-specificity ties
- confidence: sure

## The partition grip takes presses on the seam anchors at mid-height
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:106 (createPartitionLayer)
- scenario: In RimContour, drag the seam anchor vertically to y=0.5 and release. Then try to drag it vertically again. The partition layer sits above both curves and claims the anchor's exact center within its grip hit box, so this press starts a horizontal partition drag instead.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: partition and anchor hit regions overlap
- confidence: sure

## Moving the rim seam can reverse the spline's anchor order
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:161 (moveSeam)
- scenario: At the default seam x=0.25, drag the bevel's interior anchor to x≈0.249 and the spline's first interior anchor to x≈0.251. Both moves are allowed. The new seam bounds are about [0.259, 0.241]. Move the seam with the InitialB control and the clamp picks 0.259, placing the spline's first anchor to the right of its next anchor and breaking the function constraint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seam clearance can exceed space between neighboring anchors
- confidence: sure

## The plot takes the undo shortcut from an embedded text input
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:133 (onSvgKeyDown)
- scenario: Render a text input inside a foreignObject in a custom layer. After a curve edit, type in the input and press Cmd+Z on Mac or Ctrl+Z elsewhere. The input's key bubbles to the plot, which undoes the curve edit and prevents the browser's text undo. The history branch runs before any layer handler can handle the key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history shortcut ignores the focused target
- confidence: sure

## Removing the active layer leaves the editor in a drag until another pointer event
- where: packages/ui/src/components/CurveEditor/CustomLayer.tsx:44 (CustomLayer registration cleanup)
- scenario: Start dragging a layer in a sidebar and turn its visibility off with a keyboard shortcut while the pointer stays down and still. The layer unregisters, but the plot remains busy, its keyboard handler refuses other edits, and the session keeps its listeners. The gesture checks whether its layer is still registered only on move or end, so the consumer's preview and onCancel stay pending after the layer unmounts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/layerHost.ts, packages/ui/src/components/CurveEditor/useLayerGesture.ts
- size: function
- cause: unregister does not notify the active gesture
- confidence: sure

## The live function control accepts a path that doubles back in x
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:28 (Interactive)
- scenario: In TwoDimPath, drag the second point from x=0.3 to x=0.8, past the third point at x=0.7. Then toggle Constrain to function. The story reuses the unordered state, so the drawn path still passes through x=0.8 and then x=0.7 and can have multiple y values at the same x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the live constraint toggle retains incompatible point order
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

<!-- done: 7 findings, files read: 12 -->
