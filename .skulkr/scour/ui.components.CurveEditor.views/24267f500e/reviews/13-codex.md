## Locked and pinned anchors take the movable hover fill
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:42 (anchor hover)
- scenario: In EasingCurve, hover a pinned-both endpoint. The hover selector has greater specificity than .anchor.pinned, so the fixed endpoint switches from its pinned fill to the same fill as a movable anchor. The same happens to a caller-locked point.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hover selector includes immovable marks and outranks pinned fill
- confidence: sure

## Keyboard context menus can delete a different layer's point
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:169 (onSvgContextMenu)
- scenario: Stack two editable function layers with coincident interior anchors. Tab to the lower anchor and invoke the context-menu key. menuPoint recovers the lower anchor's center, but dispatchContextMenu walks the layers top down and offers the hit to the upper layer, so its anchor is deleted in place of the focused one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: keyboard target reduced to coordinates before pointer-style routing
- confidence: sure

## Undo consumes the shortcut when the curve has no undo step
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:149 (onSvgKeyDown)
- scenario: Place a default CurveEditor inside an authoring UI with a parent undo handler that respects defaultPrevented. Make an edit elsewhere, then focus the curve before making any curve edits and press Cmd/Ctrl+Z. The empty local history changes nothing, but the event is prevented and the parent cannot undo its edit. The same applies at either end of the local redo history.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/useLayerHistory.ts
- size: function
- cause: unconditional shortcut consumption after a possibly empty history traversal
- confidence: sure

## The bevel width control accepts a range the story cannot display
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.stories.tsx:247 (RimContour)
- scenario: Set Initial bevel width to 0.75 or 0.95. The control retains the chosen value and remounts the demo, but seamBounds caps the initial seam at 0.49 because the next spline anchor is at 0.5. Likewise 0.05 draws at 0.11. The advertised initial-width control should reflect the seam it sets.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: control bounds disagree with initializer bounds
- confidence: sure

## A drag can cross a neighbor the owner moved during the edit
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)
- scenario: Start dragging the middle point of a 1D curve with x positions 0, 0.4, and 0.9, and move it once. While it is held, have the owner move the last point to 0.6 and preserve the dragged point. Continue dragging to 0.7. The function layer still sees the held list with the old neighbor at 0.9 and permits the move. pointsPart then writes just the dragged point into the latest owner's list, producing 0, 0.7, 0.6. The drag should constrain against the current neighbors and show the owner's change.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/pointsPart.ts
- size: design
- cause: the gesture reads a whole-list draft while the edit writes a part of the latest list
- confidence: sure

## A custom mark's context menu can also trigger a curve edit
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:161 (onSvgContextMenu)
- scenario: Supply a custom renderAnchor whose SVG child handles contextmenu and calls preventDefault to show its own menu. Right-click that child on a deletable interior anchor. The bubbling event still reaches onSvgContextMenu, which dispatches the function layer's default deletion at the same point. The handled menu should leave the point in place.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: context menu dispatch ignores defaultPrevented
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
