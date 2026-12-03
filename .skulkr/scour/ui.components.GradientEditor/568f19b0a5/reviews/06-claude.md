# Findings: ui.components.GradientEditor

## A handle press with a pointermove but no motion sends `onInput` and then neither `onChange` nor `onCancel`
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:148 (DragPoint, onMove / onEnd)
- scenario: a pen press (pressure changes fire `pointermove` at the press coordinates), or any browser that fires a `pointermove` at the press point, on a gradient handle. `useHandleDrag` forwards that move, so `onMove` sets `sent = true` and calls `onDrag(held(p), 'input')`; `held(p)` is `at`, turned back through `toLocal(toScreen(...))`, which need not round-trip exactly (a radial radius from `distance(toLocal(edge), center)`, a rotated or scaled view). On release `moved` is false (`away()` compares raw client coordinates), so `onEnd` skips the commit and nothing else fires. A previewing caller is left holding a preview that is never committed or canceled (a transaction opened on `onInput` stays open), and for a commit-only caller `useEditDraft` keeps showing the drifted draft while `value` is unchanged. Should: a release with `sent` true but `moved` false end the edit, by cancel (sending the start value back) or by commit.
- evidence: read (`useHandleDrag` in packages/routing/src/interactions/handleDrag/handleDrag.ts calls `onMove` on every pointermove and reports `moved` separately; whether a given browser sends a motionless pointermove was not run)
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: `onEnd` decides on `moved` only, ignoring `sent`
- confidence: likely

## Hard stops paint as a soft ramp on the stop track
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:104 (GradientStops, paintTrack)
- scenario: a gradient with a hard edge, i.e. two stops at one offset (`{0.5, red}, {0.5, blue}`), a common stripe pattern. The track is painted from 32 evenly spaced samples (64 off sRGB) that CSS lerps between, so the jump from red to blue is drawn as a ~3% wide ramp, and a stop that is not on a sample grid point (e.g. 0.3) loses its corner. The ramp under the handles does not show the gradient being edited. Should: sample at the stop offsets as well (both sides of a coincident pair), or in sRGB hand the stops to CSS directly.
- evidence: read (`paintGradientTrack` and `sampledCssStops` sample `gradient(t)` at `samples` even points)
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/Slider/paintGradientTrack.tsx
- size: function
- cause: even sampling ignores stop offsets
- confidence: likely

## `onSelectionChange` fires twice when an add or delete lands on a stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:63 (GradientStops, focusNext land callback) and :120 (track onFocus)
- scenario: a press on bare track adds stop N (or Delete removes a handle). After the commit renders, the effect in `useFocusAfterCommit` calls `land`, which calls `select(N, …)` (reports, since `asked` ≠ N) and then `handleEls()[N].focus()`. The focus fires the track's `onFocus` synchronously, inside the same effect before React re-renders, so that handler's `select` closes over the old `asked` and reports N again. The caller hears `onSelectionChange(N)` twice for one edit. Should: report once (e.g. skip the `select` in `land` when it is about to focus, or have `select` compare against the last reported index in a ref).
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useStopSelection.ts
- size: line
- cause: `select` compares against render-time `asked`, stale inside the effect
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
