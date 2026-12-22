## Dragging the radial radius perpendicular to its arm changes the radius
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:157 (renderForKind)
- scenario: In the radial story, drag the radius handle from (240,120) to (240,180). The radius grows from 80 to 100 and the handle moves right, even though the drag has no component along the handle's horizontal arm. Dragging across the center's x coordinate with that vertical displacement then jumps from roughly 60 to the one-pixel minimum. Projecting onto the radius arm would give a continuous change along the handle's permitted direction.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: line
- cause: Euclidean distance combined with a signed axis test
- confidence: sure

## Handles overshoot the pointer on a CSS-scaled stage
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:137 (DragPoint)
- scenario: Put the 320×240 linear story stage inside an ancestor with transform: scale(2). Drag the end handle 40 client pixels right. The SVG has no offsetWidth or offsetHeight, so clientToCanvas uses a scale of 1. The endpoint moves by 40 overlay units, displayed as 80 client pixels, where it should move by 20 overlay units and stay under the pointer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: HTML box scaling applied to an SVG element
- confidence: sure

## A delayed add loses its selection when the caller rebuilds the unchanged stop list
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: Click to add a stop in a controlled editor whose onChange starts an asynchronous save. While saving, the caller rerenders with a copied array of the same old stops. The hook clears the pending landing because the copy has a different identity and the old length. When the caller applies the committed array, focus and selection stay on the previous stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: line
- cause: reference equality used for the pending baseline
- confidence: sure

## Removing the last of four stops with the button drops keyboard focus
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:182 (GradientStops)
- scenario: Select the last of four stops in storage order, Tab to its Remove button, and activate it. The selection moves from index 3 to index 2, so the keyed StopEditor unmounts the focused button. The focus request is false because three stops remain and focus was on the button, so the next Tab starts from the page's fallback instead of continuing at the gradient editor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: removal focus checks the new count but overlooks keyed remounts
- confidence: sure

## A bare-track click can discard a typed stop position
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:156 (GradientStops)
- scenario: Type 20% into the first stop's position field without pressing Enter, then click a bare part of the track. Slider's trackRun prevents the pointer's default focus change and inserts immediately. The insertion selects the new index and unmounts the keyed old position field before it can commit on blur. The first stop stays at its old offset even though clicking away from a valid typed edit should commit it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: insertion runs before a suppressed blur
- confidence: likely

## A curved track misreads checker sizes expressed in rem
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:14 (sizeToTheme)
- scenario: Use the GradientEditor inside Along as in GradientStops.track.test.tsx and theme the transparency checker with --wzl-checker-size: 0.5rem. At a 16px root font size the straight track repeats every 8px, but the curved track writes an SVG pattern width and height of 0.5 user units, making its checker almost disappear.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx
- size: function
- cause: parsing a CSS dimension as a unitless pixel count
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
<!-- done: 6 findings, files read: 18 -->
