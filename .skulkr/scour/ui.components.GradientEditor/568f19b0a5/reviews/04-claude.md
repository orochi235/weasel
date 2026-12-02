## Gradient handles carry `aria-readonly` on `role="button"` when read-only
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:84 (HandleOverlay), spread at :186 (DragPoint)
- scenario: `<GradientHandles readOnly …>` (or inside a `ReadOnly` scope) → `useControlHold(props.hold ?? {})` runs with the default `readonlyRole: true`, so `hold.focus` holds `'aria-readonly': true`, and DragPoint spreads it onto a `<circle role="button">`. `button` does not take `aria-readonly`; every other kit control drawing buttons (SwatchGrid, Timeline, Transport, PageTabs, Tree) passes `{ readonlyRole: false }`, and `holdCases.fixtures.tsx` asserts such targets must not carry the attribute.
- evidence: read (controlHold.tsx:65-73, grep of `readonlyRole` callers)
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: readonlyRole default not overridden for button role
- confidence: sure

## Adding a stop reports `onSelectionChange` twice
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:62-65 (useFocusAfterCommit landing) with :118-121 (track onFocus)
- scenario: press bare track → `onAddThumb` arms `request(stops.length, …, { focus: true })`; after the commit renders, `land` calls `select(index)` (setOwn + `onSelect(index)`), then `handleEls()[index].focus()` fires the track's `onFocus` synchronously, which calls `select(index)` from the same render's closure where `asked` is still the old index, so `index !== asked` and `onSelect(index)` fires a second time. A controlled-selection consumer that logs, records history or toggles on each report sees two selection events for one add. Same on Delete-key removal when focus moves to a different handle element.
- evidence: read (useStopSelection.ts:30-34 compares against the render-time `asked`)
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: function
- cause: focus-driven select uses stale `asked` after a programmatic select
- confidence: likely

## Delete/Backspace mid-drag removes a stop that the drag's release then restores
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:123-129 (track onKeyDown)
- scenario: drag a stop's handle with the pointer (it has focus), press Delete before releasing → `remove(index, true)` commits the shorter list; the Slider's drag buffer (useThumbDrags.ts:62-100) still holds every original thumb, so pointerup `finish`es by committing the buffer, which brings the deleted stop back while the selection/focus has already moved to its neighbor. The keydown handler should ignore Delete while a thumb drag is live (as DragPoint does for arrow keys with `dragging`).
- evidence: read
- severity: low
- size: line
- cause: removal not gated on an active slider drag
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

<!-- done: 3 findings, files read: 14 -->
