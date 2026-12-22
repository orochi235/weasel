## A drag draws the old point list after the owner replaces it
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)
- scenario: Start dragging a middle anchor in the controlled editor, then have the owner add or remove a different anchor while the pointer is held. The layer still renders and hit-tests the cached pre-update list. Further moves are computed against that list, including its old neighboring bounds. The latest owner list should be used with the held anchor's draft.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/pointsPart.ts
- size: design
- cause: whole-layer draft shadows controlled points
- confidence: sure

## The plot consumes undo even when its history has no step
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:150 (onSvgKeyDown)
- scenario: Focus a curve anchor in a host with document undo, before making any curve edit or after undoing the last one. Ctrl/Cmd+Z calls the empty plot history and still prevents default, so a surrounding undo binding that honors defaultPrevented cannot undo the document. A plot with no applicable step should leave the shortcut available.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/useLayerHistory.ts
- size: function
- cause: history shortcut consumption ignores whether a step restored state
- confidence: sure

## A handled child context menu can still delete a curve anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:165 (onSvgContextMenu)
- scenario: Use renderAnchor to attach a context menu to a mark and preventDefault when it opens, allowing the event to bubble as useContextMenu does. The plot still dispatches its own context edit at the same anchor and can delete it. An event already handled by the child should leave the curve in place.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx
- size: line
- cause: missing defaultPrevented guard
- confidence: sure

## Keyboard context menus can delete a different layer's anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:167 (onSvgContextMenu)
- scenario: Stack two editable function layers with coincident interior anchors and tab to the lower layer's anchor. Shift+F10 locates the center of that focused anchor, then topmost geometric hit testing sends deletion to the upper layer. Keyboard deletion should address the focused mark's layer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/layerDispatch.ts
- size: function
- cause: keyboard target reduced to a pointer position
- confidence: sure

## Locked and fully pinned anchors take the interactive hover fill
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:42 (.anchor:hover)
- scenario: Hover a locked point or a fully pinned endpoint in an enabled editor. The hover selector has higher specificity than the pinned fill selector, so the mark changes from gray to the same highlight a movable anchor uses even though it cannot move. It should retain the gray fill used to signal that state.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/CurveEditor.module.css
- size: line
- cause: hover selector includes non-movable marks
- confidence: sure

## Undo can restore unsorted points after the story switches to an ordered curve
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:37 (Interactive)
- scenario: In TwoDimPath, drag an interior anchor across a neighbor, then make another edit while the points are still out of x order. Switch Constrain to function, which sorts the current list, and undo the last edit. The existing history writes its unsorted snapshot straight to setValue. The ordered editor should continue to receive x-ordered points after undo.
- evidence: read
- severity: low
- fix: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx
- size: function
- cause: ordering applied only on the control transition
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
