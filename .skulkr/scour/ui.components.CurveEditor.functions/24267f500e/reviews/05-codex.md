## Dragging a pinned-both endpoint can move it into the plot
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:77 (withAnchorMoved)
- scenario: Show a function with a pinned-both endpoint at x=0 in a plot currently showing x=0.05 to 1. Press just inside the left edge where the endpoint is within the anchor hit radius, then drag. The handler copies the endpoint's original coordinates but clamps them afterward, moving the endpoint to x=0.05. A pinned-both endpoint should keep its coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
- size: function
- cause: immovable endpoint sent through drag and range clamp
- confidence: sure

## An ordered curve press can insert an anchor outside xClamp
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:152 (pressOnCurve)
- scenario: Display a domain='1d' series at x=0, 0.5 and 1 on a [0,1] plot, then restrict editing with xClamp=[0,0.3]. Click the curve near x=0.75, away from the anchor hit radii. The insert first clamps to 0.3, then the segment clamp raises it to 0.5, outside the editable range. With no overlap between the segment and xClamp, this press should not insert.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: successive clamps with disjoint intervals
- confidence: sure

## A full function layer can swallow presses on an editable layer below it
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:55 (hitTest)
- scenario: Put a click-curve function layer that has reached maxPoints above a keyframe layer. Click a lower key where the upper curve crosses it far from its own anchors. The upper layer reports a curve hit, then declines the press at the maxPoints check. Dispatch stops at that hit, leaving the lower key untouched even though the upper curve could not take the press.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: curve hit eligibility ignores point capacity
- confidence: sure

## A drag can reverse ordered anchors at a cropped plot edge
- where: packages/ui/src/components/CurveEditor/functionAnchorEdits.ts:92 (withAnchorMoved)
- scenario: In domain='1d', keep anchors at x=0.49 and x=0.495 with distinct y positions, set xClamp=[0,1], and show x=0.5 to 1 in a 200-pixel-wide plot. Press at the left edge at the first anchor's y, then drag vertically. The first anchor's neighbor caps its x at 0.495, but the final plot clamp moves it to 0.5, past its neighbor. A drag should keep their x order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: plot clamp overrides neighbor bounds
- confidence: sure

## A snap target outside the key time bounds can mask a valid target
- where: packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx:92 (keyGesture)
- scenario: With xClamp=[0,1] and snapX=[0.95,1.01], drag a key to x=0.99 on a 100-pixel-wide plot spanning [0,1] with a six-pixel snap radius. The out-of-bounds 1.01 wins, then clamps to 1. The in-bounds 0.95 is within reach and should win among eligible targets.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: out-of-bounds targets participate in snap selection
- confidence: sure

## A non-finite anchor can capture presses anywhere in the plot
- where: packages/ui/src/components/CurveEditor/hitTest.ts:28 (hitTestAnchor)
- scenario: A consumer passes an anchor array with a leading NaN value from a missing measurement followed by valid points. Its plot distance is NaN, which survives the radius test and initializes best. Comparisons against it then reject every valid anchor, so the invalid anchor captures both near and distant presses. Only anchors within the hit radius should qualify.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inverted distance comparison accepts NaN
- confidence: sure

## A non-finite curve chord can capture presses anywhere in the plot
- where: packages/ui/src/components/CurveEditor/hitTest.ts:71 (hitTestCurve)
- scenario: A sampled curve starts with a chord containing a NaN coordinate, followed by finite chords. A press gives that first chord a NaN distance, which survives the radius test and prevents every later distance from winning. The chord should be skipped so the finite curve can be hit normally.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inverted distance comparison accepts NaN
- confidence: sure

## Hiding the curve disables the documented first-point click
- where: packages/ui/src/components/CurveEditor/createFunctionLayer.tsx:122 (onEmptyPointerDown)
- scenario: Start an interactive layer with no points, curve=false and addPointMode='click-curve'. Clicking inside the plot does nothing because curveTakesPresses is false. AddPointMode promises that a click anywhere in the plot adds a point while there are fewer than two anchors, and this configuration cannot get started through that interaction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: curve visibility gate reused for empty-space bootstrap
- confidence: sure

## Files read

packages/ui/src/components/CurveEditor/anchorRules.ts
packages/ui/src/components/CurveEditor/createFunctionLayer.tsx
packages/ui/src/components/CurveEditor/createKeyframeLayer.tsx
packages/ui/src/components/CurveEditor/functionAnchorEdits.ts
packages/ui/src/components/CurveEditor/functionCurve.ts
packages/ui/src/components/CurveEditor/functionLayerTypes.ts
packages/ui/src/components/CurveEditor/functionMarks.tsx
packages/ui/src/components/CurveEditor/hitTest.ts
packages/ui/src/components/CurveEditor/index.ts

<!-- done: 8 findings, files read: 9 -->
