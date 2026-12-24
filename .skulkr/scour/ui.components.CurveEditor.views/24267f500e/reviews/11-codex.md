## An empty inner undo stack swallows the outer editor’s undo shortcut
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:149 (onSvgKeyDown)
- scenario: Put a curve editor in a property panel inside a document editor that handles Ctrl/Cmd+Z on a parent and respects defaultPrevented. Edit the document, then focus the plot before making any curve edits and press undo. The plot prevents default even though its history restores nothing, so the document cannot undo. The same happens at the end of the plot’s redo stack.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/useLayerHistory.ts
- size: function
- cause: shortcut consumption is independent of whether history restored a layer
- confidence: sure

## A drag hides the owner’s updates to other anchors
- where: packages/ui/src/components/CurveEditor/CurveEditor.tsx:122 (CurveEditor)
- scenario: Use a controlled curve whose onInput adjusts another anchor to preserve a relationship, such as moving two interior anchors together. While the first anchor is dragged, the editor renders the entire prior layer list even after the owner supplies the adjusted second anchor. The second anchor jumps to its new position only when the drag ends. The draft for the dragged point should compose with the owner’s current values for the other points.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/pointsPart.ts
- size: function
- cause: the held draft replaces the whole controlled list
- confidence: sure

## A custom anchor’s context menu can also delete the anchor
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:161 (onSvgContextMenu)
- scenario: Return an SVG mark from CurveEditor’s renderAnchor with an onContextMenu handler that prevents default and opens a menu for the anchor. Right-click a removable interior anchor. The plot still dispatches the already-handled event to FunctionLayer, whose context-menu handler deletes the anchor while its menu opens. Preventing default should spend the event as it does for a child’s handled key.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: missing defaultPrevented guard before context-menu dispatch
- confidence: sure

## Keyboard context menus fail when the editor is rendered into an iframe portal
- where: packages/ui/src/components/CurveEditor/LayeredCurveEditor.tsx:76 (menuPoint)
- scenario: Portal the editor from a parent React app into a same-origin iframe and press Shift+F10 on a focused interior anchor. The iframe SVG element fails instanceof against the parent realm’s Element, so the editor discards the keyboard context-menu event instead of resolving it to the focused anchor.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: cross-realm DOM check uses the module’s global constructor
- confidence: sure

## Hover makes an immovable anchor look active
- where: packages/ui/src/components/CurveEditor/CurveEditor.module.css:42 (anchor hover rule)
- scenario: In the EasingCurve story, hover a pinned-both endpoint. It takes the same active fill as a movable anchor even though the mark cannot move. The hover selector is more specific than the pinned fill selector, so it overrides the immovable mark’s gray fill.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hover styling includes immovable anchors
- confidence: sure

## The story’s interpolation control offers choices the plot ignores
- where: packages/ui/src/components/CurveEditor/CurveEditor.stories.tsx:67 (Interactive story controls)
- scenario: Set Constrain to function in the TwoDimPath story, then set Interpolation to linear. The control reports linear while the plot still draws a monotone spline because the function constraint forces that interpolation. Hide or disable the interpolation control while the constraint dictates the choice.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: the story exposes an inactive option as a live control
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
