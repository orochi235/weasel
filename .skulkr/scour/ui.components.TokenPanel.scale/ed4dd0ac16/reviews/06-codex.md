## Completing a numeric value can unmount the focused text editor
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:33 (TokenControl)
- scenario: In a controlled panel with two pixel dimensions and an unset dimension in the same group, type `12px` into the unset row. As soon as the value parses (already at the numeric prefix), itemsOf reaches the default three-step threshold and replaces the rows with a scale. The focused Input unmounts before the rest of the value can be typed, even though TokenControl tracks text focus to keep the editor open through the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/items.ts, packages/ui/src/components/TokenPanel/TokenPanel.tsx
- size: design
- cause: live grouping ignores the active text editor
- confidence: sure

## Arrow steps and pointer drags have different writable resolution
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:66 (ScaleSlider)
- scenario: In a dimension scale with 8px, 16px, and 2000px steps, the amount precision is whole pixels. An arrow can move the large step by one pixel, but the fixed 0.001 log-coordinate drag snap creates gaps of about 1.39px near 2000px, so some whole-pixel amounts cannot be reached by a normal drag even with an arbitrarily precise pointer.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/ScaleSlider.tsx
- size: function
- cause: fixed log snap before rounding in amount space
- confidence: sure

## Browser-only color conversion changes the markup during hydration
- where: packages/ui/src/components/TokenPanel/TokenControl.tsx:29 (TokenControl)
- scenario: Server-render and hydrate a panel with the `color(display-p3 1 0 0)` token produced by the DTCG flattener. Without a document, toHex returns null and the server renders a span swatch. In a browser that converts this color through canvas, the first client render creates a native color input in the same slot. React encounters a hydration mismatch and regenerates that subtree instead of attaching to the server markup.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/TokenPanel/TokenControl.tsx
- size: function
- cause: environment-dependent rendering before hydration completes
- confidence: sure

## A scale wholly below the slider's write precision cannot be dragged
- where: packages/ui/src/components/TokenPanel/ScaleSlider.tsx:40 (ScaleSlider)
- scenario: Give the same dimension group three very fine positive tracking values such as 0.00001em, 0.000015em, and 0.00002em, using the same fine-em input path exercised by Scale.test.tsx. The track extends only to 0.00003em. Every position rounds to zero at four places, and useScaleEdits rejects zero, so all three visible thumbs are dead to dragging. The track should either support writable values or omit a drag control that cannot edit them.
- evidence: read
- severity: low
- fix: packages/ui/src/components/TokenPanel/ScaleSlider.tsx
- size: function
- cause: track range sits entirely below the decimal write grid
- confidence: sure

## Files read

packages/ui/src/components/TokenPanel/Scale.module.css
packages/ui/src/components/TokenPanel/Scale.tsx
packages/ui/src/components/TokenPanel/ScaleSlider.tsx
packages/ui/src/components/TokenPanel/TokenControl.tsx
packages/ui/src/components/TokenPanel/TokenPanel.module.css

<!-- done: 4 findings, files read: 5 -->
