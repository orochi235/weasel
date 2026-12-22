## A radial radius drag jumps when it crosses the center's vertical line
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:157 (renderForKind)
- scenario: In the Radial story, drag the radius handle diagonally until its intended position is 40 px below and 1 px right of the center, then move 1 px left. The radius drops from about 40 px to 1 px in that step. A scalar handle constrained to the +x arm should approach its minimum continuously as the pointer crosses the center's perpendicular line.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: signed half-plane test applied to unsigned Euclidean distance
- confidence: sure

## Adding a stop can discard an uncommitted position typed for the previous stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:156 (GradientStops)
- scenario: Type 25% for the first stop in the TwoStops story and immediately press bare track before the NumberField idle commit. Slider's trackRun prevents native focus transfer and commits the new stop immediately. Selecting the added stop unmounts the old position field. When that field commits on unmount, its old callback constructs a stop part for two stops, whose read rejects the new three-stop paint. Leaving the position field by pressing the track should commit the typed position as well.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Slider/sliderDrags.ts
- size: function
- cause: track insertion precedes the position field's focus-loss commit
- confidence: likely

## A delayed unrelated edit can satisfy an earlier declined insertion's focus request
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:66 (useFocusAfterCommit)
- scenario: Decline a bare-track insertion while focus stays on the original thumb, then use its arrow key and apply that offset change asynchronously. The offset commit overwrites the pending insertion's commit. Once the offset arrives, the waited branch checks equality with the offset commit and calls land with the nonexistent appended index. This can report an out-of-range selection and save it as the editor's internal selection.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending landing is associated with every commit and delayed arrival ignores expected length
- confidence: sure

## Changing the target to another gradient of the same kind leaves the old drag open
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:59 (GradientHandles)
- scenario: Keep the overlay mounted during an endpoint drag and change SceneGradientHandles' nodeId or slot to another linear gradient. SceneGradientHandles renders GradientHandles in the same position, the endpoint part still reads successfully, and the next pointer move uses the latest projection and callbacks to write into the new target. Releasing should end the original edit without moving the replacement target.
- evidence: read
- severity: medium
- fix: packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx
- size: design
- cause: edit scope has no owner identity and the canvas wrapper reuses it across targets
- confidence: sure

## A zero-radius gradient steps along the wrong screen axis when rotated
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:150 (renderForKind)
- scenario: Load a radial gradient with radius zero through a rotated local-to-screen frame, such as a zero-radius SVG radial gradient on a node rotated 90 degrees. The coincident center and radius points make unit(center, edge) fall back to screen +x. Right or Up then steps perpendicular to the actual radius arm and lands on the floor, while Left or Down can also grow the radius. Keyboard steps should use the projected local +x direction already calculated for the floor.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: zero-length arm uses the generic screen-axis fallback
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

<!-- done: 5 findings, files read: 18 -->
