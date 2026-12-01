# Findings: ui.components.GradientEditor

## Adding a stop, or removing one with focus on the track, reports `onSelectionChange` twice for the same index
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:62 (useFocusAfterCommit land callback) with :127 (track onFocus)
- scenario: Click bare track to add a stop. `useFocusAfterCommit`'s effect calls `land`. That runs `select(n, false)`, which calls `setOwn(n)` and `onSelect(n)`, then runs `handleEls()[n].focus()` right away. Focus fires the track's `onFocus`, which calls `select(n)` again. Neither `own` nor the controlled prop has re-rendered yet, so `asked` still holds the old index, the `index === asked` guard misses, and `onSelectionChange(n)` fires a second time. Delete-key removal and the remove button at the last stops do the same, because they land with `focus: true`. It should fire once per selection change.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: function
- cause: guard compares with not-yet-rendered state
- confidence: likely

## A linear gradient's handles can be dropped on each other, giving a zero-length gradient, while radial enforces a floor
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:82 (renderForKind, linear DragPoints)
- scenario: With an identity `toScreen` (as in the stories), drag "Gradient end" onto "Gradient start". Pointer coordinates are whole pixels, so `to` can equal `from` exactly, and it is committed. A zero-length linear gradient has no direction: canvas paints it as a flat color, and `withGradientKind` reads radius 0 / angle 0 from it. The radial radius handle in the same file clamps to a one-pixel `floor` for exactly this degenerate case, so the two kinds settle "may the geometry collapse" in opposite ways.
- evidence: read
- severity: low
- size: line
- cause: no minimum segment length on the linear endpoints
- confidence: likely

## Pressing Delete while dragging that stop's handle brings the deleted stop back on release
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:131 (track onKeyDown → remove)
- scenario: Press and hold a handle, start dragging, then press Delete while the pointer is still down. `remove` commits a list without the stop. But the Slider's drag buffer (`useThumbDrags.beginThumbDrag`) still holds the old thumb list. On pointer up, `finish` commits that buffer, which puts the deleted stop back and un-shifts every index after it. The pending focus request is matched against the wrong list. Delete should be ignored mid-drag, the way `DragPoint`'s key handler ignores arrow steps while `dragging.current` is set.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: key removal not gated on an active thumb drag
- confidence: likely

## A held (disabled or read-only) overlay's handles still show the grab cursor and take the press
- where: packages/ui/src/components/GradientEditor/handleOverlay.module.css:21 (.handle)
- scenario: Render `<GradientHandles readOnly>` (or inside a Disabled scope). `HandleOverlay` sets `data-held` on the svg, but no rule reads it. `.handle` keeps `cursor: grab` / `:active { cursor: grabbing }` and `pointer-events: auto`, so hovering or dragging a handle that moves nothing looks live, and the press is swallowed instead of passing through to the canvas. Under `[data-held]` the handle should drop the grab cursors.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.module.css
- size: line
- cause: data-held has no stylesheet rule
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

<!-- done: 4 findings, files read: 14 -->
