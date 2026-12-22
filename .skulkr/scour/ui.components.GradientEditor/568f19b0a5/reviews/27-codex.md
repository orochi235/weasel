## A conic drag back to its starting direction commits a change
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:189 (renderForKind)
- scenario: Start with the repository's 270° conic angle, drag the angle handle away, then return to its original position before releasing. atan2 returns about −90° and the numeric edit commits it as a different value, although the arm returned to its starting direction.
- evidence: read
- severity: medium
- size: function
- cause: principal-angle conversion loses the starting angle's representation
- confidence: sure

## The linear endpoint can finish less than a screen pixel from its opposite endpoint
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:104 (renderForKind)
- scenario: With a view that scales x by 10 and leaves y alone, put the fixed end at (0, 0) and the moving end at (100, 0) in screen pixels. Drag the moving end to (0, 0.2). The inverse of a pixel along the almost-horizontal vector from the fixed end to the old handle is about 0.1 local units, so apart accepts the 0.2-local-unit vertical gap. The intended minimum screen gap is one pixel.
- evidence: read
- severity: low
- size: function
- cause: pixel floor uses the direction to the previous endpoint
- confidence: sure

## A zoom during an overlay drag makes the handle jump away from the pointer
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:142 (DragPoint)
- scenario: Drag a linear endpoint with the view at 1×, then zoom to 2× around the view origin before the next pointer move. The latest toLocal converts the start-frame handle pixel plus pointer delta, so the next move can halve the endpoint's local coordinate even with almost no pointer motion. The drag should account for the view change while preserving its grab.
- evidence: read
- severity: medium
- size: function
- cause: stale screen anchor paired with a live inverse transform
- confidence: sure

## A focused position field can commit while an opacity press already owns the gradient
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:180 (GradientStops)
- scenario: Start an opacity drag, before it sends its first input, and use another input device to change the stop position. The position callback calls edits.step directly. There is no active outer edit until the first opacity input, so the position change commits despite the pressed-range reservation documented in this component.
- evidence: read
- severity: low
- size: line
- cause: position edits bypass the pressed-range guard
- confidence: likely

## A rejected stop removal can arm the focus logic for a subsequent edit
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:161 (GradientStops)
- scenario: With three stops, drag the selected stop's opacity and right-click a track handle with a mouse while the opacity edit is still active. The slider's context menu requests removal and removed arms a landing, but the outer edit refuses the track change. The opacity commit then associates its stop list with that leftover landing. The removal should be declined before it can arm a landing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: focus request is made before edit ownership is established
- confidence: sure

## A late stop insertion takes focus back from a field in the editor
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:59 (useFocusAfterCommit)
- scenario: A controlled caller applies a track insertion asynchronously. While it is pending, tab to the stop position field and begin typing. The focus listener leaves the request armed because the field is inside the stops root. When the insertion arrives, it selects and focuses the new handle, interrupting the subsequent field interaction.
- evidence: read
- severity: medium
- size: function
- cause: pending focus is only invalidated by focus outside the editor
- confidence: sure

## Recreating the unchanged stop list loses selection after an asynchronous insertion
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: A controlled editor constructs its stop array from its model at render time. On insertion it sets a saving flag, then updates the model after the save. The intermediate render supplies an equivalent copy of the old list. The hook clears the request because the array identity changed and the length is still the old one. When the saved list lands, the new handle is neither selected nor focused.
- evidence: read
- severity: medium
- size: function
- cause: unchanged pre-commit list detected only by reference identity
- confidence: sure

## Keyboard users cannot add gradient stops
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:156 (GradientStops)
- scenario: Open the two-stop gradient and navigate with Tab. The handles and stop row are reachable and existing stops can be edited, but the only insertion path is the slider's bare-track pointer press. There is no keyboard action or focusable add control to create a third stop.
- evidence: read
- severity: medium
- size: design
- cause: insertion is exposed only as a track press
- confidence: sure

## Files read

packages/ui/src/components/GradientEditor/GradientEditor.module.css
packages/ui/src/components/GradientEditor/GradientEditor.stories.tsx
packages/ui/src/components/GradientEditor/GradientEditor.tsx
packages/ui/src/components/GradientEditor/GradientHandles.stories.module.css
packages/ui/src/components/GradientEditor/GradientHandles.stories.tsx
packages/ui/src/components/GradientEditor/GradientHandles.tsx
packages/ui/src/components/GradientEditor/GradientStops.module.css
packages/ui/src/components/GradientEditor/GradientStops.tsx
packages/ui/src/components/GradientEditor/StopEditor.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 8 findings, files read: 18 -->
