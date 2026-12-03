# Findings: ui.components.GradientEditor

## Shift+ArrowDown on a small radial radius handle grows the radius instead of shrinking it
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:110 (renderForKind, radial radius DragPoint onDrag)
- scenario: a radial gradient whose radius is 4 overlay px; focus the "Gradient radius" handle and press Shift+ArrowDown. `DragPoint` steps the point `COARSE_STEPS` (10) px back along `axis`, to 6 px past the center on the far side; the radius handler takes `distance(toLocal(p), value.center)`, which is 6 px, so the radius grows from 4 to 6. Any radius under 10 px moves to `|r − 10|` rather than to the 1-px floor (r = 5 doesn't move at all; r = 8 goes to 2). It should clamp at the floor, as a plain ArrowDown at the floor does. Pointer drags through the center behave the same way, but there the pointer's position is what the user asked for; a "decrease" key that increases is plainly wrong.
- evidence: read (arrowMove in packages/quantity/src/spin.ts gives ±10 with Shift; DragPoint's `axis` step at handleOverlay.tsx:179-182)
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx
- size: line
- cause: the radius is read as an unsigned distance, not as a signed projection on the axis
- confidence: sure

## A drag-off removal loses its focus/selection landing when a commit-only caller applies the commit later
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:47 (committing), packages/ui/src/components/GradientEditor/GradientStops.tsx:105 (commit)
- scenario: `GradientEditor` used without `onInput`, with an `onChange` that applies the value on a later tick (a store that dispatches async). Drag the selected stop off the track to remove it. During the drag `useEditDraft` shows the draft list, so `committing` records `from` = the draft list that last rendered (n stops). `onChange` clears the draft in the same handler, so the next render shows `props.value.stops`, a different array that is still n long. The effect sees `stops !== commit.from` and `waited` false, compares the length (n) with the expected n − 1, and drops the request. When the caller's value lands a tick later, nothing selects or reports the new index, so the selection is not moved off the removed stop as `afterRemoval` decided. The hook's doc says a caller that applies the commit later is waited for, but that only holds when the list on screen at commit time is the one that stays on screen. Removal by Delete or by the Remove button has no draft, so it works.
- evidence: read (useEditDraft.ts: onChange calls setDraft(null); the Slider tests show onInput frames during a drag-off before the commit)
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: `from` is taken from the draft, which the commit itself discards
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
