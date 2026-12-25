## A stop whose color `parseColor` cannot read makes the gradient editor throw while rendering
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:29 (stopTrack)
- scenario: `<GradientEditor value={{ kind: 'linear-gradient', …, stops: [{ offset: 0, color: 'var(--brand)' }, { offset: 1, color: '#fff' }] }}>`. `GradientStopTrack` calls `stopTrack(ramp)` in a `useMemo` during render. `colorSampler` and `plainSamples` throw on a color `parseColor` cannot read, so the whole editor's tree unmounts. It should draw without that ramp, or draw a fallback, and stay editable so the reader can replace the color. The preview chip already guards this case (`blendableStops` in `packages/paint/src/paintPreview.ts:80`), and `ColorField` shows such a color as black. A press on the track or Add stop would throw the same way, through `sampleColorRamp` (GradientStops.tsx:141 and :267).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: unguarded throwing color parse in render
- confidence: sure

## A press on the track is swallowed while a color pick is still open, and does not finish the pick
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:209 (GradientStops, `canInsert`; also `insert` at line 134)
- scenario: pick a color for a stop where the native picker has sent `input` but not yet `change` (a picker that stays open beside the page), then press bare track to add a stop. The color's edit is open, so `canInsert()` is false and `onAddThumb` returns null. The slider has already called `preventDefault` on the press, so the color input keeps focus and its blur never commits the pick. The press adds nothing, and every later track press is dead until focus moves some other way. `insert` blurs the position field for this same reason, and the kind and blend-space switches call `picks.finish(...)` first. The track should also finish the pick and then add the stop.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: pending color pick not finished before an insert
- confidence: likely

## "Add stop" looks and acts enabled in a read-only editor, where it does nothing
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:223 (GradientStops, `onAdd`)
- scenario: `<GradientEditor readOnly …>` or the editor inside `<ReadOnly>`, with two or more stops. `onAdd` is withheld only when `order.length < 2`, and a kit `Button` ignores a read-only scope unless it holds a value (`useButtonAccess`). The button is therefore drawn enabled and focusable, and a click is silently refused by `edits.step`. The Remove button beside it is disabled, because `removable` checks `props.readOnly`. Add stop should be disabled the same way.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: line
- cause: read-only missing from the add condition
- confidence: sure

## Arrow keys held with Alt, Control or Meta move a gradient handle and cancel the browser or app shortcut
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:184 (DragPoint, `onKeyDown`)
- scenario: focus a `GradientHandles` point and press Alt+ArrowLeft (browser Back) or Cmd/Ctrl+Arrow (an app shortcut). `arrowMove` is given only `key` and `shiftKey`, so the handler calls `preventDefault` and commits a one-pixel edit of the gradient. The chord should pass through untouched, as it does on the stop track's thumbs: `thumbKeys.ts:35` returns on `altKey || ctrlKey || metaKey`, "the page's shortcut".
- evidence: read
- severity: medium
- size: line
- cause: modifier keys not checked
- confidence: sure

## A read-only or reasoned-disabled gradient handle still swallows the arrow keys
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:187 (DragPoint, `onKeyDown`)
- scenario: `<GradientHandles readOnly …>`, or `disabled` with a `disabledReason`, keeps its points focusable. Focus one and press ArrowDown: `e.preventDefault()` runs before `edits.begin` refuses, so nothing moves and the page does not scroll either. A held control should leave the key alone. `ControlHold.gate` exists for this ("would take its event … though its callback were refused"), and the slider passes no key handler while it refuses.
- evidence: read
- severity: low
- size: line
- cause: key handler not gated by the hold
- confidence: sure

## Delete or Backspace with a modifier removes a gradient stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:275 (GradientStopTrack, `onKeyDown`)
- scenario: focus a stop handle and press Cmd+Backspace, Ctrl+Delete or Alt+Backspace, which belong to the page or app. The handler checks only `event.key`, so it prevents the default and removes the stop. The same thumb's arrow handler treats Alt, Control and Meta chords as not its own (`thumbKeys.ts:35`), so one handle answers the question two ways.
- evidence: read
- severity: low
- size: line
- cause: modifier keys not checked
- confidence: sure

## Dragging the conic angle handle onto the center throws the drag back to its starting angle
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:210 (angleAt)
- scenario: a conic gradient at angle 0, its tip 60px right of the center. Drag the tip round to 90°, then straight back to the center point and release there. At the center `angleAt` returns `from`, the angle the edit began with, not the angle the drag had reached. The gradient jumps from 90° to 0°, and the release counts as no change, so the drag is canceled. With no direction to read, it should keep the last angle.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientHandles.tsx, packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: fallback uses the edit's start, not its current value
- confidence: sure

## With a non-finite stop offset in the list, dragging another handle moves the wrong stop
- where: packages/ui/src/components/GradientEditor/useTrackEdit.ts:28 (useTrackEdit, `send`)
- scenario: stops `[{ offset: NaN, … }, { offset: 0.5, … }, { offset: 1, … }]`. The ramp code supports this: `ColorRamp` documents a non-finite offset as placed evenly, and the track paints it so. Drag the 0.5 handle. `send` finds the moved stop by `thumb.value !== stop.offset`, which is always true for the NaN stop, so `held` becomes 0. The dragged stop stays put, and stop 0 is written with its own NaN. An `Infinity` offset does the same, since the slider hands its thumb back clamped to 1, and that stop is then rewritten to 1. The edit should go to the handle that was dragged. The handles and the position field also take the raw offset, not the place the ramp draws the stop at.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: moved stop inferred by inequality with an offset the slider normalizes
- confidence: sure

## A stop added while a position is typed is not selected when the host applies the two commits separately
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:142 (GradientStops, `insert`)
- scenario: type a new position for a stop, then press bare track. `insert` blurs the field, which commits the typed position, then commits the added stop. The landing is recorded with `from: props.value.stops`, the list before both commits. A host that applies commits asynchronously, one render each (a server or worker store), first renders the typed position. `useFocusAfterCommit` sees a list that differs from `from`, finds its length does not match, and drops the landing. When the added stop then arrives it is neither focused nor selected, though it is for the same host with nothing typed. The landing should also wait through the typed commit's list (`base.value.stops`).
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
- size: function
- cause: landing compared against a list from before the typed commit
- confidence: likely

## On a curved track the transparency checker is cut off at the box, where the ramp over it is not
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:21 (CheckerBand)
- scenario: a gradient editor inside an `Along` whose shape runs to the edge of its box, such as an arc of radius 100 in a 200px box, with a translucent stop. The checker is a `div` at `inset: 0` with a mask of `0..100%` of its bounding box, so it paints nothing outside the box. The slider's band is an `overflow: visible` stroke, half of which falls outside there. The outer half of the band then shows the track face through the translucent ramp instead of the checker. The checker should cover the whole band, as the ramp does.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/stopTrack.module.css
- size: function
- cause: masked box smaller than the stroked band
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
packages/ui/src/components/GradientEditor/blendSpaces.tsx
packages/ui/src/components/GradientEditor/handleOverlay.module.css
packages/ui/src/components/GradientEditor/handleOverlay.tsx
packages/ui/src/components/GradientEditor/index.ts
packages/ui/src/components/GradientEditor/stopParts.ts
packages/ui/src/components/GradientEditor/stopTrack.module.css
packages/ui/src/components/GradientEditor/stopTrack.tsx
packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts
packages/ui/src/components/GradientEditor/useStopSelection.ts
packages/ui/src/components/GradientEditor/useTrackEdit.ts

<!-- done: 10 findings, files read: 19 -->
