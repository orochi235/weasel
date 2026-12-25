## A stop color `parseColor` cannot read throws in render and takes the whole editor down
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:29 (stopTrack), reached from GradientStops.tsx (GradientStopTrack's `useMemo`)
- scenario: `<GradientEditor value={{ kind: 'linear-gradient', …, stops: [{ offset: 0, color: 'var(--accent)' }, { offset: 1, color: '#fff' }] }} />` (also `currentColor`, `lab(…)`, `lch(…)`, `color(display-p3 …)`). `stopTrack` calls `colorSampler(ramp)` and `plainSamples(ramp)` while rendering, and `colorSampler` is documented to throw on such a color, so the React tree unmounts to the nearest error boundary. `GradStop.color` is any string and `ColorRamp.stops` documents a `var()` as allowed. `ColorField`, in the same editor, reads such a color as black, and `paintGradientTrack` could still draw it as CSS. The editor should show the gradient so the stop can be recolored. `sampleColorRamp` in `insert` and `onAddThumb` throws the same way.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: throwing color parser called on an open string in render
- confidence: sure

## `owner` is dropped for a kind with its own `Editor`, so a mesh corner's pick carries on into the next paint
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:148 (renderBody)
- scenario: `PaintInput` passes `owner={subject}`. With a mesh gradient on node A, the reader opens a corner's color picker and previews a color, then the selection moves to node B, also a mesh. `GradientStops` gets `owner` and ends A's edit, but the `<Editor value onInput onChange onCancel />` branch gets neither `owner` nor a `key`. `MeshEditor`'s edit stays open: A never gets its starting paint back or an `onCancel`, and later ticks of the still-open picker, and its close, call B's `onInput`/`onChange` and recolor B's corner.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx, packages/ui/src/components/PaintInput/paintKindEditor.tsx, packages/ui/src/components/MeshEditor/MeshEditor.tsx
- size: function
- cause: owner not forwarded on the registered-editor path
- confidence: sure

## A position being typed is committed to the next owner's stop when both stops sit at the same offset
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:187 (`<StopEditor key={selected}>`)
- scenario: Owner A's first stop is at 0. The reader types `20` in its position field, then presses another shape on the canvas, which changes `value` and `owner` on pointerdown, before the field blurs. B's first stop is also at 0, as most gradients' are. `StopEditor` is keyed by the stop index alone, so the field stays mounted, and React Aria's `NumberField` resets its text only when its `value` changes, which it did not. The blur then commits 20% through the new render's `onOffsetChange`, moving B's stop. The text is a draft in the field rather than an open edit, so `edits.end()` on the owner change does not reach it. `owner` is documented to end the previous owner's stop edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: field key ignores owner
- confidence: sure

## A press on the track does nothing while a color pick is open, and leaves the pick open
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:166 (`canInsert`) and :136 (`insert`)
- scenario: The reader recolors a stop in a picker that stays open and leaves the color input focused (the macOS color panel), then presses bare track to add a stop. The pick's edit is still open, so `canInsert` answers false and `onAddThumb` returns null. The slider has already called `preventDefault` on the pointerdown, which suppresses the focus change that would have blurred the color input and committed the pick. So no stop is added, and every further press on the track is refused the same way until something else takes focus. A press on a handle works, because it focuses the thumb first, and the kind and space switches finish the pick with `picks.finish`. `insert` settles a typed position by blurring it but refuses on an open pick.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/GradientEditor/GradientEditor.tsx
- size: function
- cause: open color pick not finished before an insert
- confidence: likely

## A gradient or mesh handle takes Alt, Ctrl and Cmd arrow chords as nudges
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:184 (DragPoint `onKeyDown`)
- scenario: With a handle focused, Alt+ArrowLeft (browser back), Cmd+ArrowLeft or an app's Ctrl+Arrow shortcut moves the point a pixel, commits an undoable edit, and calls `preventDefault` on the chord. `arrowMove` is given only `shiftKey`, and nothing checks the other modifiers. The kit's slider thumbs (`thumbKeys.ts`: "A chord with Alt, Control or Meta is the page's shortcut") and `useSpanSeek` leave those chords alone, so the gradient editor's own track and its on-canvas handles answer the same key differently.
- evidence: read
- severity: low
- size: line
- cause: missing modifier guard
- confidence: sure

## Leaving the position field untouched can move the stop, and typing a nearby value can be ignored
- where: packages/ui/src/components/GradientEditor/StopEditor.tsx:12 (`shown`)
- scenario: Stops at 0.5 and 0.505 (the track adds on a 0.005 step), and Add stop puts one at their midpoint, 0.5025. The field formats it as `50.3%`, since Intl rounds the decimal half up, but `shown(0.5025)` is `Math.round(502.49999999999994)` = 502. Focusing the field and tabbing out has React Aria commit the parsed text, 0.503. `shown(0.503)` = 503 differs from 502, so `onOffsetChange(0.503)` fires: an undoable edit from a blur that typed nothing, which is what this guard is there to prevent. Typing `50.2` in that field gives 502 = 502 and is silently discarded, though the field showed 50.3. Any offset on a half of a tenth of a percent whose product with 1000 lands just under the half does this.
- evidence: read
- severity: low
- size: function
- cause: float rounding disagrees with the formatter's
- confidence: likely

## "Add stop" stays live in a read-only editor and does nothing
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:195 (`onAdd`)
- scenario: `<GradientEditor readOnly …>`: `removable` includes `!props.readOnly`, so the remove button is disabled, but `onAdd` is withheld only when there are fewer than two stops. A plain `Button` is not held by a read-only scope, so Add stop is drawn enabled, focusable, and announced as available, and its click is refused inside `edits.step`. It should be disabled as its neighbor is.
- evidence: read
- severity: low
- size: line
- cause: read-only not applied to onAdd
- confidence: sure

## A stop with a non-finite offset takes the drags of the stops after it
- where: packages/ui/src/components/GradientEditor/useTrackEdit.ts:28 (`send`)
- scenario: `stops: [{ offset: NaN, … }, { offset: 0.5, … }, { offset: 1, … }]`. The paint package accepts a non-finite offset and places it evenly, as CSS does. `send` finds the moved stop by the first `thumb.value !== stop.offset`, and `NaN !== NaN`, so dragging or stepping the second stop is taken as an edit of the first, and the second never moves. With `offset: -Infinity` or `Infinity` the slider hands the thumb back at the track's end, 0 or 1, which also differs, so dragging another stop writes 0 or 1 into the infinite one instead. `stopOrder` compares the same raw offsets, so the stops' numbering disagrees with the ramp drawn too.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useTrackEdit.ts, packages/ui/src/components/GradientEditor/useStopSelection.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: moved stop inferred by strict inequality on raw offsets
- confidence: sure

## An added stop is not selected or focused when a typed position commits just before it and the caller applies the two separately
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:57 (landing layout effect)
- scenario: The reader types a position, then presses bare track. `insert` blurs the field, which commits the position (`onChange` #1), then commits the added stop (`onChange` #2). The landing is recorded with `from: props.value.stops`, the list before either. A caller that applies commits asynchronously, one render each, first renders the moved position with the old count. That list differs from `from`, so the effect clears `pending`, and `correspondingStops` answers null for the length mismatch. When the render with the new stop arrives nothing is pending, so the stop is neither selected nor focused, and Delete or an arrow key acts on the old stop. Without the typed position, the same late caller lands correctly.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: pending landing dropped on the first differing list
- confidence: sure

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

<!-- done: 9 findings, files read: 19 -->
