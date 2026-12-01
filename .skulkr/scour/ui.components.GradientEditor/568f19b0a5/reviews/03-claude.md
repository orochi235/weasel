# Findings: ui.components.GradientEditor

## Dragging an unselected stop off the track hands the selection to the previously selected stop, not the removed stop's neighbor
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:135 (onRemoveThumb → removed → useStopSelection.afterRemoval)
- scenario: stops A(0), B(0.5), C(1), A selected. Press C and drag it off the track. The press focuses C, so `select(2)` queues a state update, but Slider's `beginThumbDrag` runs synchronously in the same pointerdown handler and captures that render's `props`. Its `onEnd` (useThumbDrags.ts:93) calls the `onRemoveThumb` closure from the render where `selected` was still 0 and `order` was the pre-drag order. `afterRemoval(2)` then reports `lost: false, next: 0`, and the selection lands on A. The documented rule in `afterRemoval` ("Losing the selected stop hands the selection to the stop before it") says it should land on B, because C was the selected stop when it was removed. The pre-drag `order` is also used, so a stop dragged across its neighbors before being dropped off picks its "stop before" from where it started.
- evidence: read (useThumbDrags.ts:62-104 captures `props` per begin; useSliderPointer.ts:37-43 focuses the thumb, then begins the drag in the same handler)
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useStopSelection.ts (or packages/ui/src/components/Slider/useThumbDrags.ts, to read `onRemoveThumb` through the latest-handlers ref)
- size: function
- cause: stale closure over selection captured at drag start
- confidence: likely

## A press on a gradient handle never focuses it, so the arrow keys after a drag move a different point
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:142 (DragPoint, useHandleDrag onStart)
- scenario: tab to "Gradient start", then press and drag "Gradient end" with the mouse, release, and press ArrowRight to nudge it. `useHandleDrag` calls `preventDefault()` on pointerdown (routing handleDrag.ts:177), which suppresses the focus the press would give the circle. DragPoint never calls `focus()` itself, so focus stays on "Gradient start" and the nudge moves that point instead. Slider handles the same case by focusing the thumb explicitly (useSliderPointer.ts:35-37, "preventDefault below suppresses the focus the press would otherwise give the thumb").
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: press does not focus its handle after preventDefault
- confidence: likely

## An arrow key on one point during another point's drag clears the shared session, so the drag's commit or cancel is lost
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:171 (DragPoint onKeyDown) and :50 (useOverlayEdit emit/session)
- scenario: a consumer with `onInput` applies previews to its value. Focus is on point B, which is easy to reach because a press does not move focus (see above), while the mouse drags point A. Pressing an arrow key runs B's `onKeyDown`. B's `dragging` ref is false, so it calls `session.begin()`, overwriting the overlay-wide `from` with the mid-drag value, and then commits, which sets `from` to null. When A's drag ends, `emit('commit')` compares against `valueRef.current`, which already holds A's last preview, so `deepEqual` holds and A's `onChange` never fires. If A's drag is instead canceled with Escape, `session.cancel` finds `from` null and never sends `onInput(start)`, so A's preview stays applied with no commit. The `dragging` guard covers only the same point, but the session is shared by every point in the overlay.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: overlay-wide edit session with only a per-point drag guard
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
