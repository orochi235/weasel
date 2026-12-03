## Two handles dragged at once (two fingers) share one edit session, so the second drag's cancel leaves its preview applied
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:62 (useOverlayEdit)
- scenario: On a touch screen, finger 1 drags "Gradient start" and finger 2 drags "Gradient end". Each DragPoint has its own `useHandleDrag`, so both start, and `useHandleDrag`'s "second finger mid-drag is not a new drag" guard is per handle, not per overlay. Both press into the one `edit` ref: finger 2's `begin` overwrites `from` with finger 1's live preview (`valueRef` is `props.value`, which an `onInput` caller has updated). When finger 1 commits, `close()` clears the ref; finger 2's later `input` emits no longer set `sent`. If finger 2 is then canceled (Escape or a lost pointer), `cancel(close())` gets `null`, so `onInput(open.from)` never runs and only `onCancel` fires. The caller is left drawing finger 2's last preview even though that edit was canceled. Arrow keys also go through while finger 2 is still dragging, because `active()` reads false. Expected: each drag has its own session, or a second drag is refused while one is running.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: a single overlay-wide edit ref, but a drag guard on each handle
- confidence: likely

## Removing a stop by dragging it off the track loses the selection move when a commit-only caller applies the commit later
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:46 (committing), packages/ui/src/components/GradientEditor/GradientStops.tsx:107 (commit)
- scenario: The caller passes no `onInput`, so `useEditDraft` makes `stops` the drag's draft, and it applies `onChange` asynchronously (a store update a tick later). The editor holds its own selection. The user selects stop index 2, then drags stop index 0 off the track. `removed()` requests index 1 (the selection shifted down) and `committing` records `from` as the draft list. `onChange` clears the draft, so the next render shows the *old* `props.value`. That list is not `from`, so the request settles immediately without ever reaching the "waited" state. The length check fails (old length ≠ expected), and the request is dropped. When the async value arrives, nothing re-selects, and `own` still says 2, which now names a different stop: the stop editor jumps to the stop that used to be index 3, or falls back to the first stop. The docstring promises that a caller who applies later "is waited for while the list stays as it was". That holds for the remove button and Delete, where there is no draft, but not for a drag.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: `from` is taken from the draft-shown list, not from the caller's value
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
