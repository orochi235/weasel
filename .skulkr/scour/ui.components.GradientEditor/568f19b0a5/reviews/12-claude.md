# Findings: ui.components.GradientEditor

## A deferred commit of an added or dragged-off stop never lands its selection when the consumer is commit-only
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:43 (useFocusAfterCommit effect); packages/ui/src/components/GradientEditor/GradientStops.tsx:105 (commit)
- scenario: `<GradientEditor>` with `onChange` only (no `onInput`), where the consumer applies the commit a render later (a store round trip). Click bare track to add a stop: Slider's `onInput` carries the appended thumb, so `useEditDraft` holds a draft of n+1 stops and `stops` is that draft. On release `committing` records `from` = the draft list; `onChange` clears the draft, so the next render shows the old prop list (n stops). That list is `!== from`, so the effect settles at once with `waited` false and `n !== n+1`: the request is dropped, the new stop is neither selected nor focused when the consumer's value arrives. The same happens to a stop dragged off the track (draft of n−1). The hook's contract ("a caller that applies the commit later is waited for while the list stays as it was") holds only when no draft was shown; Delete-key removal (no draft) waits correctly, so the two paths answer the same case differently.
- evidence: read (useEditDraft.ts clears the draft in `onChange`; `shown` falls back to `value`)
- severity: medium
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: `from` is the drafted list, not the list the consumer still holds
- confidence: likely

## Ending a still press on one handle drops the edit another pointer is dragging, so its Escape leaves the preview in place
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:73 (useOverlayEdit session), :160 (DragPoint onEnd)
- scenario: Touch: one finger drags the linear "Gradient end" handle (session `begin`, `onInput` previews sent); a second finger taps "Gradient start" without moving. The tap's `onStart` calls `session.begin()`, replacing `edit.current` with `{ from: <current prop value>, sent: false }`; its `onEnd` (not moved) calls `session.end()`, which closes that edit. The first drag now has no open edit: Escape calls `session.cancel()` → `cancel(null)`, which skips `onInput(open.from)` and only calls `onCancel`, so an `onInput` consumer keeps the dragged preview as its value. Also `active()` reads false mid-drag, so arrow keys on another point commit under the live drag, the case the keyboard guard exists to stop.
- evidence: read
- severity: low
- size: function
- cause: one shared edit slot for every point's gesture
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
