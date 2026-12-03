# Findings: ui.components.GradientEditor

## A second pointer drag on another handle overwrites the overlay's one edit record, so a cancel no longer restores what it began from
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:59 (useOverlayEdit — `edit` ref, `session.begin`)
- scenario: on a touch screen, finger 1 drags "Gradient start" (begin records from=V0; consumer with `onInput` now holds preview V1). Finger 2 presses "Gradient end" — each `DragPoint` has its own `useHandleDrag`, so it starts — and `begin` overwrites the record with from=V1. Finger 1 lifts: `emit('commit')` closes finger 2's record and commits. Finger 2's drag then runs with no record (`sent` untracked); a pointercancel or Escape calls `cancel(close())` with `null`, so only `onCancel` fires and no `onInput(from)` restores the value. An `onInput` consumer is left showing finger 2's abandoned preview. The keyboard path already refuses a step while `session.active()`, but a second pointer press is not refused.
- evidence: read (handleOverlay.tsx useOverlayEdit/DragPoint; routing handleDrag.ts:199 only blocks a second press on the same handle)
- severity: low
- size: function
- cause: one shared edit record across independently draggable points
- confidence: likely

## A stop added or removed by dragging, with a commit-only caller that applies the commit later, never gets its selection or focus
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:50 (committing) with GradientStops.tsx:86 (useEditDraft)
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- scenario: a `GradientEditor` is given `onChange` but no `onInput`, and the caller applies the commit on a later tick (a store dispatch). Press bare track to add a stop: during the drag `GradientStops` shows `useEditDraft`'s draft (n+1 stops), so `committing` records `from` = the draft list. `onChange` drops the draft at once, so the next render shows the caller's old value (n stops). That differs from `from`, so the effect treats the commit as already applied, finds length n ≠ n+1, and clears the request. When the caller's value arrives, nothing lands: the new stop is neither selected nor focused. Removing a stop by dragging it off the track fails the same way, and there the selection index is never shifted, so the editor row can end up on a different stop. The hook's doc promises "A caller that applies the commit later is waited for while the list stays as it was".
- evidence: read (useEditDraft.ts:29–40 clears the draft in `onChange`; useFocusAfterCommit.ts:38–47)
- severity: low
- size: function
- cause: `from` taken from the draft-shown list, not the caller's value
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
