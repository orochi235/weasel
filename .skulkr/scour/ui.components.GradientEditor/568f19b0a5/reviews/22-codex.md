## Coincident geometry handles hide the center or start from pointer input
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:146 (renderForKind)
- scenario: An imported SVG radial gradient with r="0" retains radius zero. The radius button is painted directly over the center button with the same hit area, so dragging the visible handle can only change the radius. Moving the center with a pointer first requires changing the radius. Imported linear gradients with equal endpoints likewise only offer the end to pointer hit testing.
- evidence: read
- severity: low
- fix:
- size: design
- cause: coincident handles have identical hit areas
- confidence: sure

## Dragging an SVG handle inside a scaled panel moves it by the wrong distance
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:136 (DragPoint)
- scenario: Put the GradientHandles story's 320px stage inside a parent with transform: scale(2). With the story's identity transforms, dragging Gradient start 20 client pixels should move its SVG center 10 units. The SVG root has no offsetWidth or offsetHeight, so clientToCanvas uses scale 1 and applies 20 units. The handle visibly travels 40 client pixels.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: HTML box scale detection used for SVG
- confidence: sure

## Changing a gradient kind during a native color preview can restore the previous kind
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:99 (switchKind)
- scenario: In a browser with a nonmodal native color chooser, preview a color and switch from a stop gradient to a registered mesh editor while the chooser edit is open. The kind switch only checks pressed ranges, then converts the preview and commits. The stop editor unmounts and its edit cleanup can send the old gradient back through onInput. A live caller applying both callbacks, as in the Mesh story, can end up back on the old kind after clicking the switch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: design
- cause: switch ignores open color edits
- confidence: likely

## A later edit can retarget a pending stop selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:68 (useFocusAfterCommit)
- scenario: A controlled three-stop editor queues the result of a Delete for later application while focus stays on the track. Before it applies, use an arrow key to adjust a remaining stop, also queued. The arrow commit overwrites the deletion's expected stop list. When the queued deletion arrives, it fails the equality check and the deletion's selection and focus never land on the intended neighbor.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending landing accepts unrelated commits
- confidence: sure

## A second pointer on a stop can cancel an opacity drag
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:127 (GradientStops)
- scenario: Drag the selected stop's opacity with one finger until it previews. While still holding it, press a different stop with another finger. The stop Slider can focus its thumb before the parent track edit checks the pressed opacity range. The focus handler changes selection, and the keyed StopEditor unmounts and cancels the opacity drag. The second pointer should leave the first drag and its target alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: edit exclusion runs after selection side effects
- confidence: likely

## A second pointer can arm a removal while a color edit owns the gradient
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:161 (GradientStops)
- scenario: With three stops and an opacity edit previewing, right-click a thumb with a second pointer. The remove callback requests a selection landing before useTrackEdit refuses the track commit. If the opacity edit then commits, that unrelated commit is recorded as the removal's commit. After a delayed controlled write, useFocusAfterCommit can land on the requested neighbor even though the stop count never dropped.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: function
- cause: removal landing is armed before the edit is accepted
- confidence: likely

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
