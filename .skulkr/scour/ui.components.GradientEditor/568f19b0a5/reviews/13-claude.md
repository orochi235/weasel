## A hold that starts mid-drag leaves the overlay's edit open: the preview is never put back, and arrow keys on every point stay dead
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:155 (DragPoint)
- scenario: a `GradientHandles` drag is under way (session.begin ran on the live session, `onInput` previews sent, `edit.current.sent = true`) when the app makes the overlay `disabled` or `readOnly`, for example while it saves. On the next render `session` becomes `NO_SESSION` and `onDrag` becomes the gated no-op. useHandleDrag reads the latest callbacks through `optsRef`, so the release calls the gated `onDrag(…, 'commit')`, which is ignored, or `NO_SESSION.end()`, and Escape calls `NO_SESSION.cancel()`. The live session's `edit.current` is never closed. The consumer is left showing the last preview with no `onChange` and no `onCancel`, and `session.active()` stays true for good, so the guard at `if (session.active()) return;` swallows every later arrow key on every point of the overlay until some future drag begins and closes an edit. What should happen: the edit is canceled, with `onInput(from)` and then `onCancel`.
- evidence: read (handleOverlay.tsx DragPoint `session = hold?.refuses ? NO_SESSION : live` and `hold.gate`; routing handleDrag.ts `optsRef = useLatest(opts)`)
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: session and gate chosen per render, not fixed at the press
- confidence: likely

## A drag-off stop removal under a commit-only, deferred caller drops its selection move and focus
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:50 (committing), packages/ui/src/components/GradientEditor/GradientStops.tsx:91
- scenario: the caller passes no `onInput`, and applies `onChange` a tick later (an async store). The user drags a stop off the track to remove it. During the drag, GradientStops' `useEditDraft` shows a draft list, so `shown.current`, and with it `commit.from`, is that draft. On the release, `onChange` clears the draft, so the settle render shows `props.value.stops`. That list is not `commit.from`, so the request is settled immediately, with `arrived = stops.length === count` false (the list is still the old length), and it is dropped. When the caller then applies the removal, nothing lands. The uncontrolled selection index now names whatever stop shifted into the removed one's place, or a neighbor, and with a controlled selection `onSelectionChange` is never sent. Focus is not moved to the surviving stop either. What should happen: the request waits for the caller, as it does for a keyboard Delete, whose `from` is the props list.
- evidence: read (useEditDraft clears the draft on onChange; Slider useThumbDrags onEnd calls onRemoveThumb, onInput, then onChange)
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: `from` captured from the draft rather than the committed value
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
