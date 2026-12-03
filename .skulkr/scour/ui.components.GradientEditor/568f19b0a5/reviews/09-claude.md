# Findings: ui.components.GradientEditor

## Two simultaneous handle drags share one edit record, so canceling them leaves the first drag's preview applied
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:57 (useOverlayEdit)
- scenario: on a touch screen, one finger drags a linear gradient's start handle (`begin` records `{from: v0}`, moves send `onInput(a1)`, and an `onInput` consumer now has `value = a1`). A second finger then drags the end handle. `useHandleDrag` lets a second handle start its own drag, so `begin` overwrites `edit.current` with `{from: valueRef.current}`, which is `a1`. Then both drags cancel (Escape cancels every live session, or the browser sends pointercancel to both when it takes over the gesture). The first cancel runs `cancel(close())` against the overwritten record and sends `onInput(a1)`. The second finds `edit.current === null` and sends only `onCancel`, with no restore. The consumer is left showing `a1`, the first handle's moved position, where it should be back at `v0`. A commit by either finger also closes the other finger's record: the second drag's later Escape then restores nothing, and its later commit is compared against `props.value` rather than its own start.
- evidence: read (`useOverlayEdit` keeps a single `edit` ref; `useHandleDrag`'s `live.current?.active` guard covers only one handle, and each `DragPoint` has its own hook)
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: one edit slot shared by every point's drag
- confidence: likely

## A drag-off stop removal never moves the selection when a commit-only caller applies the commit later
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:41 (useFocusAfterCommit effect), packages/ui/src/components/GradientEditor/GradientStops.tsx:153 (onRemoveThumb)
- scenario: `GradientEditor` gets no `onInput`, so `GradientStops`' `useEditDraft` draws a draft during a stop drag, and the caller's `onChange` writes to a store that re-renders on a later tick. The user drags the selected stop off the track. `removed()` arms a request for `next` at length n−1. `commit` records `from = shown.current`, which is the draft's stops array (length n). `onChange` then clears the draft. The next render shows `props.value.stops`: still the old list, but a different array from `from`. So `stops === commit.from` is false, `waited` stays false, the length check (n ≠ n−1) fails, and the request is dropped. When the new list arrives, nothing lands. The uncontrolled selection keeps the removed stop's index, which now names the next stop in the array, or falls back to the first stop if it is past the end. A controlled `selectedStop` parent is never told (`report: lost` is lost). The hook's own doc promises that "a caller that applies the commit later is waited for while the list stays as it was".
- evidence: read (`useEditDraft` returns `draft.next` while a draft is held, and `onChange` clears it before the caller's value moves)
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: `from` taken from the draft, not from the committed value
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
