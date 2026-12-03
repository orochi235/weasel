# Findings: ui.components.GradientEditor

## Two fingers dragging two overlay handles share one edit session, so one drag's commit or cancel corrupts the other's
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:65 (useOverlayEdit, `session.begin` / `emit` / `cancel`), with DragPoint at handleOverlay.tsx:160
- scenario: on a touch screen, finger A drags "Gradient start" and finger B then presses "Gradient end". Each DragPoint has its own `useHandleDrag` session, which only refuses a second press on the *same* point (`live.current?.active`); `isPrimaryPress` checks the button, not `isPrimary`, so B's press starts a second drag. B's `session.begin()` overwrites the single `edit` ref with `from: valueRef.current`, which for a caller applying `onInput` is A's mid-drag preview. If A then presses Escape / loses its pointer, `cancel` restores B's `from` (A's preview) instead of the gradient the gesture began from. If A releases first, `close()` clears the edit, so B's later Escape runs `cancel(null)`: `onCancel` fires but `onInput` never hears the start value, leaving B's preview in place; and the keyboard guard `session.active()` reads false while B is still dragging. Expected: a press on another point while one drag runs is refused (as the Slider does with `drags.held()` for its thumbs, "a second finger's press is not a new drag"), or each drag keeps its own start.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: one overlay-wide edit ref, no cross-point guard on a new press
- confidence: likely

## Removing a stop below the selected one paints a frame with the wrong stop selected
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:37 (useEffect), with GradientStops.tsx:111 (removed)
- scenario: stops at indexes 0..3, stop 2 selected (uncontrolled). Remove stop 0 (Delete on its handle, or its context menu). The commit renders with `own` still 2, which in the shorter list names the stop that was index 3; the corrected index (1) is set only from `useFocusAfterCommit`'s `useEffect`, which runs after the browser paints. So for one frame the track highlights, and the stop row (`StopEditor`: position, color, "Stop N of M") shows, a different stop than the one the user had selected; a controlled host's handles get `onSelectionChange` a frame late. Expected: the selection lands in the same frame as the shortened list (`useLayoutEffect`, or compute the shift synchronously when the request is armed).
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: line
- cause: landing in a passive effect, after paint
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
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts

<!-- done: 2 findings, files read: 14 -->
