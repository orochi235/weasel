## Editing one of two competing fillets can erase it
- where: packages/path-tools/src/fillet/cornerRadii.ts:26 (withCornerRadii)
- scenario: Give adjacent corners on a rectangle with 100-unit sides stored radii of 80 using the geometry API. Each draws a 50-unit cut on their shared edge. Select just one and enter radius 50, or drag its widget inward to increase it. Clearing that target for the room calculation lets its neighbor grow to 80, so the edit caps the target at 20 and makes the untouched cut grow. The edited corner shrinks even though its existing 50-unit cut already fits beside the neighbor's existing cut. With stored radii of 100 the edited fillet disappears entirely.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: design
- cause: room measured after letting untouched cuts grow
- confidence: sure

## Dragging a selected closing anchor's widget can leave the other selected corners unchanged
- where: packages/path-tools/src/fillet/editFillet.ts:105 (editFilletAction)
- scenario: Use a closed polygon whose final explicit line ends on its first anchor. With the final anchor index and a second distinct corner selected, drag the widget at the first anchor. The widget names the canonical first index, so the drag treats it as unselected and edits it alone. The selected-corner commands recognize the closing index as identifying that same corner, and the drag should edit both selected corners.
- evidence: read
- severity: medium
- size: line
- cause: pressed-frame selection ignores its closing alias
- confidence: sure

## Adding a shape to a mixed sharp and rounded selection can shrink the rounded cut
- where: packages/path-tools/src/fillet/filletCommands.ts:76 (changeCorners)
- scenario: On a 100-unit square, select a corner with an 80-unit drawn cut and its sharp neighbor. Choose a shape with no radius parameter. The rounded corner requests 80 and the sharp one requests a quarter of 100. They are scaled to about 76.19 and 23.81. The command promises to keep the existing radius, and the sharp corner has room for a cut of up to 20 while keeping that radius.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/fillet/cornerRadii.ts
- size: function
- cause: existing and newly seeded cuts compete proportionally
- confidence: sure

## Overlapping widgets still trigger all pairwise comparisons
- where: packages/path-tools/src/fillet/filletWidgets.ts:77 (crowdedIn)
- scenario: Open a detailed traced path or freehand zigzag and zoom out until thousands of eligible corners and their widget placements fall within the same few screen cells. Each widget keeps scanning neighboring buckets after finding an overlapping widget, doing quadratic distance checks on overlay drawing and hit testing even when all those widgets will be discarded. A widget's crowding decision is complete after its first match.
- evidence: read
- severity: medium
- size: line
- cause: no early exit after finding a neighbor
- confidence: sure

## The shape control misses disagreement between two custom corner shapes
- where: packages/path-tools/src/fillet/filletControls.ts:82 (filletControlsState)
- scenario: Select two rounded corners set through the Curvature slider to 0.5 and 1.5. The Curvature field reports a mixed selection, but Shape reports an unmixed selection with no option pressed, the same shape state as two corners set to 0.5. The state contract says fields whose selected corners disagree are mixed.
- evidence: read
- severity: low
- size: line
- cause: custom shapes reduced to the same null before comparison
- confidence: sure

## Files read

packages/path-tools/src/fairing/fairing.tsx
packages/path-tools/src/featurePresets.ts
packages/path-tools/src/fillet/cornerRadii.ts
packages/path-tools/src/fillet/editFillet.ts
packages/path-tools/src/fillet/filletCommands.ts
packages/path-tools/src/fillet/filletControls.ts
packages/path-tools/src/fillet/filletWidgets.ts

<!-- done: 5 findings, files read: 7 -->
