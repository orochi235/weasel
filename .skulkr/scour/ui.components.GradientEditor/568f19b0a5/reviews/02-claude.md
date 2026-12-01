# Findings: ui.components.GradientEditor

## Read-only handles carry `aria-readonly` on `role="button"`, which the role does not allow
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:84 (HandleOverlay), spread at :188 (DragPoint)
- scenario: `<GradientHandles readOnly>` or the handles inside a read-only scope → `useControlHold(props.hold ?? {})` runs with the default `readonlyRole: true`, so `hold.focus` holds `aria-readonly: true`, spread onto every `<circle role="button">`. `aria-readonly` is not a supported attribute of `button` (axe `aria-allowed-attr` fails it). `useControlHold`'s own docs say it is "left off where the role does not take it", which is what `{ readonlyRole: false }` is for; the overlay never passes it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: readonlyRole option not passed for button-role targets
- confidence: sure

## A landed add/removal reports `onSelectionChange` twice for the same index
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:67 (useFocusAfterCommit callback) and :123 (track onFocus)
- scenario: click bare track to add a stop (or Delete a handle) with a caller passing `onSelectionChange`. After the commit renders, the effect calls `select(index, report)` → `onSelect(index)`, then `handleEls()[index].focus()`, which synchronously fires the track's `onFocus` → `select(index)`. That handler closes over the same render's `asked` (still the old index), so `index !== asked` passes again and `onSelect(index)` fires a second time. A controlled consumer sees two selection-change events per add/remove (two history entries, two notifications) instead of one.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: function
- cause: early-return compares against render-stale `asked`
- confidence: likely

## Focus/selection after add or remove is lost when the caller applies `onChange` later than the next render
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:22 (useFocusAfterCommit effect)
- scenario: `committing()` forces one render and the effect settles the request on it, dropping it unless `stops.length` already equals the expected count. A caller whose store applies the commit asynchronously (a microtask, a worker, a debounced scene write) renders the old length first → request dropped. Removing the selected stop then leaves the selection on its old index, which now names a different stop (or falls back to the first), and `onSelectionChange` is never told; a stop added by a track click never gets selected or focused.
- evidence: read
- severity: low
- size: function
- cause: settles on the first render after commit rather than on the first render with the expected length
- confidence: likely

## A keyboard step on one handle during another handle's drag overwrites the shared edit session
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:160 (DragPoint onKeyDown)
- scenario: drag the gradient end with the mouse while keyboard focus is on the start handle (pointer handles need not take focus) and press an arrow. The `dragging` guard is per point, so the start handle runs `session.begin()`, replacing the drag's `from` with the current value, and commits its step mid-drag. If the drag is then canceled with Escape, `session.cancel` sends `onInput` the value captured at the key step (not where the drag began) and the drag's preview is not undone; the guard's own comment names exactly this hazard but only for the dragged point.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: drag-in-progress flag is per point, session is per overlay
- confidence: likely

## Delete on a handle mid-drag removes the stop, then the drag's release brings it back
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:126 (track onKeyDown)
- scenario: press a stop handle (it takes focus), keep dragging, and press Delete. `remove` commits the shorter list immediately, but the Slider's drag buffer still holds every thumb; on release it calls `onChange` with that buffer, restoring the deleted stop (and a pending focus request is matched against the wrong length). The overlay's `DragPoint` refuses keys mid-drag for this reason; the stop track does not.
- evidence: read
- severity: low
- size: function
- cause: no mid-drag guard on the Delete path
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

<!-- done: 5 findings, files read: 14 -->
