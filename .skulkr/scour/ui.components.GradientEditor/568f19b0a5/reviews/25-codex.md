## The radius drops to its minimum along a line through the center
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:157 (renderForKind)
- scenario: In the Radial story, drag the radius handle to (161, 180), then one pixel left to (160, 180). The radius jumps from about 60 pixels to one pixel even though the pointer remains 60 pixels from the center. The distance-based placement should reach the minimum near the center instead of anywhere along its vertical diameter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discontinuous half-plane test on a distance-based radius
- confidence: sure

## Returning the conic arm to its starting direction can commit an edit
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:188 (renderForKind)
- scenario: Use the 3π/2 angle from the conic edit tests, drag its arm away, then return to the starting direction and release. Placement returns approximately −π/2, and the edit compares it with 3π/2 and commits, although the arm returned to where it began. The preview should roll back without an undo step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: principal-angle output compared to an unnormalized starting angle
- confidence: sure

## Zooming during an endpoint drag makes the handle slip away from the pointer
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:144 (DragPoint)
- scenario: Start dragging a local endpoint in SceneGradientHandles, then zoom the canvas while keeping the press held. On the next pointer move the code adds the pointer delta to the pre-zoom screen position and feeds that point through the new inverse transform. In particular, with a scaled overlay coordinate frame, the press coordinate is still expressed in the old frame. Placement should keep the screen grab offset consistent across the frame change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: function
- cause: drag anchor and pointer position measured in different frames
- confidence: likely

## The Remove button loses keyboard focus when the next selected stop has a different index
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:182 (GradientStops)
- scenario: In ManyStops, select the middle blue or green stop and activate Remove from the keyboard. The preceding stop becomes selected, changing the StopEditor key and unmounting the focused button. Because more than two stops remain, the code does not request focus and leaves the keyboard user on the page body instead of on an editor control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: refocus condition accounts for disabling the button but omits keyed remounts
- confidence: sure

## A delayed insertion can take focus back from a newer stop selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:55 (useFocusAfterCommit)
- scenario: A controlled editor defers applying a track insertion. Before the new stop arrives, tab to an existing stop so it becomes selected. Focus stays inside the editor, leaving the original request armed. Applying the insertion then changes selection and moves focus to the new handle, overriding the user's newer choice.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: only focus transitions outside the editor invalidate pending landings
- confidence: sure

## A delayed insertion loses its selection when the caller recreates the unchanged stop array
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: A controlled editor defers an insertion and renders its old, unchanged stops in a new array while a save is pending. That render clears the request because the reference differs and the insertion has yet to appear. When the caller applies the actual insertion, the new stop no longer takes focus or selection.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: reference equality used to detect a change to the stop list
- confidence: sure

## Replacing a stop list with another of the same length lets an old drag edit the replacement
- where: packages/ui/src/components/GradientEditor/stopParts.ts:12 (stopPart)
- scenario: While dragging the middle stop of a three-stop gradient, use the host's undo to restore a different three-stop list with a different middle stop. The old edit remains open because its index still exists. Continuing the drag writes to the restored stop, and canceling a live preview can restore the old gradient's offset onto that restored stop. The edit of the displaced stop should end when its target is replaced.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useTrackEdit.ts
- size: design
- cause: edit target identity depends only on index and list length
- confidence: likely

## The curved checker uses the wrong tile size for relative theme lengths
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:14 (sizeToTheme)
- scenario: Set the checker dimension token to 0.5rem and show a translucent gradient on straight and Along tracks. The straight track uses the CSS length, while the SVG pattern reads it as 0.5 user units and can appear almost solid. Both checkers should honor the theme's resolved length.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopTrack.module.css
- size: function
- cause: parsing CSS dimension text as a pixel count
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
