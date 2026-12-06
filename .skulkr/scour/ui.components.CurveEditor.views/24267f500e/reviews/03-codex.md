## Cancel can leave the last preview applied when a move and cancellation are batched
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:103 (handleLayerChange)
- scenario: With value wired to onInput, dispatch a drag move and Escape before React commits another render, as can happen when a parent batches DOM events. The move sends the changed points and queues the parent's update. The cancellation then supplies the original array, which still matches the last rendered layerStateRef, so CurveEditor drops the restoring onInput and fires onCancel. The parent commits the moved points instead of the original points.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview deduplication against the last render
- confidence: sure

## Held styling loses to active, pinned and locked anchor cursors
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:29 (.root[data-held='disabled'] *)
- scenario: Hover a pinned endpoint in a disabled CurveEditor with a disabledReason. The later .anchor.pinned rule wins at equal specificity and shows default instead of the disabled cursor. Locked anchors similarly show not-allowed in a read-only plot even though the read-only cursor rule specifies default.
- evidence: read
- severity: low
- fix:
- size: line
- cause: equal-specificity cursor rules in source order
- confidence: sure

## The story can switch an unordered path into function mode without reordering its anchors
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:34 (Interactive)
- scenario: In TwoDimPath, drag its second point to the right of its third with domain 2d, then select domain 1d. The wrapper retains list order, so the 1d curve initially doubles back. Its ordered editing routines then take neighbors in the old path order and can insert a point before an anchor with a smaller x.
- evidence: read
- severity: low
- fix:
- size: function
- cause: live mode switch retains incompatible point order
- confidence: sure

## Synchronous preview writeback corrupts a claimed drag's starting snapshot
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:127 (onSvgPointerDown)
- scenario: Use a FunctionLayer whose onInput synchronously writes state back with flushSync, for example to measure the updated SVG. Press a curve segment to insert an anchor, then press Escape. dispatchPress has already published and rendered the insert before the second snapshot is taken, so Escape restores the inserted point and its activeIndex instead of removing the point. An undo after releasing the same gesture likewise restores the already-inserted state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drag baseline read after publishing the press preview
- confidence: sure

## Curve history overrides a nested control's handled undo shortcut
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:136 (onSvgKeyDown)
- scenario: After moving a point, focus an inline editor rendered in an SVG foreignObject. If its own Ctrl/Cmd+Z handler undoes a text edit and calls preventDefault, the event still bubbles. The plot ignores defaultPrevented, also undoes the point move and consumes the shortcut. An unhandled shortcut from a native text field is also intercepted, suppressing its native undo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: history shortcut lacks event ownership checks
- confidence: sure

## A reasoned hold leaves nested kit controls interactive
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:193 (LayeredCurveEditor)
- scenario: Put a kit Button inside a foreignObject child, then pass disabled and disabledReason to CurveEditor or LayeredCurveEditor. The plot remains reachable to expose the reason and only gates its own event handlers. The button never receives the disabled scope and still fires when pressed, despite the disabled container contract in docs/conventions.md.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: plot hold is wrapped but not scoped to children
- confidence: sure

## A removed layer leaves its drag session active until another gesture event
- where: packages/ui/src/components/CurveEditor/CustomLayer.tsx:44 (CustomLayer)
- scenario: Start dragging a layer and have its consumer remove it from the still-mounted plot while the pointer is held. Unregistering only removes the entry from the registry. With no further movement or release, its preview is not rolled back, onCancel is not called, and the editor's busy check still rejects keyboard edits on surviving layers. The removed layer's session can also intercept the next Escape.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx, packages/ui/src/components/CurveEditor/useLayerGesture.ts
- size: design
- cause: layer teardown does not notify the gesture owner
- confidence: sure

## The rim partition can move a seam endpoint past an interior anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:135 (seamBounds)
- scenario: With the seam at 0.25, drag the nearest bevel and spline interior anchors toward it until their x values are about 0.24975 and 0.25075. The function layers allow these gaps. The partition then gets a lower bound near 0.25975 and an upper bound near 0.24075. Moving the partition grip chooses the lower bound, placing the spline's first point to the right of its second and breaking its x order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: seam clearance exceeds the layers' allowed anchor gaps
- confidence: sure

## Empty-plot insertion bubbles the press to a competing parent handler
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:123 (onSvgPointerDown)
- scenario: Place a click-empty CurveEditor in a draggable panel whose pointerdown handler starts the panel drag for events that bubble to it. A press on an existing anchor is consumed by the editor, but a press on empty plot space inserts a point and also starts the panel drag. The empty-space handler has already taken the press by publishing the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: propagation stops for hit-test claims only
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

<!-- done: 9 findings, files read: 12 -->
