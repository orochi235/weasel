# Findings: ui.components.GradientEditor

## A hold that starts mid-drag strands the overlay's open edit: previews never canceled, arrow keys dead afterward
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:154 (DragPoint)
- scenario: the user is dragging a `GradientHandles` point (so `session.begin()` ran on the live session and `onInput` previews went out, `sent: true`), and the overlay becomes held mid-drag (`readOnly` or `disabled` flips, say a lock arriving from elsewhere). On that render `session` switches to `NO_SESSION` and `onDrag` becomes `hold.gate(...)` = ignore. `useHandleDrag` reads the latest options, so the release calls the gated `onDrag(..., 'commit')` (a no-op) and Escape or a lost pointer calls `NO_SESSION.cancel()`. The live session's `edit.current` is never closed. Result: the caller is left showing the last preview, with no commit and no cancel (the edit protocol's "a preview ends in a commit or a cancel" is broken), and once the hold lifts, every arrow key on every point returns early at `if (session.active()) return;` until a new pointer drag happens to overwrite `edit.current`. Expected: a drag already under way ends or cancels on the session it began on, or the hold cancels the open edit (send the `from` value back to `onInput`, then `onCancel`).
- evidence: read (handleOverlay.tsx DragPoint and useOverlayEdit; routing handleDrag.ts `optsRef = useLatest(opts)`)
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: session and gate chosen per render, not pinned per drag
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

<!-- done: 1 findings, files read: 14 -->
