## Removing a selected stop can drop keyboard focus
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:182 (GradientStops)
- scenario: With four stops, tab to the Remove button for the last stop and activate it. Three stops remain, so refocus is false. Selection moves to the previous index and the keyed StopEditor unmounts the focused button, leaving focus on the page instead of on a surviving editor control.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: refocus checks the remaining count but ignores the editor key
- confidence: sure

## A late stop insertion overrides a newer selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:52 (useFocusAfterCommit)
- scenario: Have a controlled editor apply an insertion asynchronously, then tab to or click an existing handle while waiting. The in-editor focus change leaves the pending insertion armed. When the inserted list arrives, it steals focus and replaces the user's newer selection.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending focus is only cleared on focus outside the editor
- confidence: sure

## A vertical drag grows a radial gradient on an untransformed overlay
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:157 (renderForKind)
- scenario: In the Radial story, drag the radius handle straight down by 60 px from its starting radius of 80. The handle moves 20 px right because the code measures the hypotenuse, even though the pointer never moved along the handle's horizontal axis.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: radius is measured from an off-axis point
- confidence: sure

## Returning a conic drag to its press point can commit a changed angle
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:189 (renderForKind)
- scenario: Start a resolved conic gradient at angle 4 radians, move the angle handle and return exactly to the press point. atan2 gives the equivalent negative angle, so numeric equality treats the return as a changed edit and commits it. Returning to the press point should restore the original angle and cancel the preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: pointer return recomputes a normalized angle
- confidence: sure

## Recreating an unchanged stop list drops a pending selection
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (useFocusAfterCommit)
- scenario: A controlled editor derives its stop list from document state on each render, creating a fresh array. The user adds a stop, and the parent renders a saving indicator before the document edit arrives. The new array still has the same stops, but the identity check treats it as a new list and clears the request. When the document applies the insertion, the newly added stop is never selected or focused.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: referential identity used to detect a changed stop list
- confidence: sure

## A synchronous preview can consume the insertion before focus is armed for its commit
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:68 (useFocusAfterCommit)
- scenario: The parent applies onInput with React flushSync and uses onChange to record the finished edit. Pressing the bare track inserts a stop. The new list renders during onInput before the committing callback runs. Committing then records the already-inserted list as the old list, so the request waits on a change that already happened and the inserted stop never takes focus.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: baseline captured after preview delivery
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
