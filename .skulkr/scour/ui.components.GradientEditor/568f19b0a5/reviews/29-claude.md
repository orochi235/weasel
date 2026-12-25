## A stop color `parseColor` cannot read throws while the editor renders
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:28 (stopTrack)
- scenario: `<GradientEditor>` is given a gradient with a stop of `var(--accent)`, `currentColor` or `lab(50% 40 20)`. `stopTrack` calls `colorSampler(ramp)` and `plainSamples(ramp, …)` inside `useMemo`, and both parse every color eagerly with `parseColor`, which throws, so the whole editor (and whatever panel holds it, with no error boundary) unmounts. It should still draw the handles and let the stop be recolored. `GradStop.color` is a plain `string`, `ColorRamp` documents `var()` as a legal stop, `ColorField` falls back to black for such a color, and the gradient preview (`paintPreview.ts` `blendableStops`) guards exactly this case. `sampleColorRamp` in `GradientStops.tsx` (`insert`, `onAddThumb`) throws on the same paint in the press or click handler, and needs the same guard.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: ramp sampled without checking that its colors are readable
- confidence: sure

## "Add stop" stays enabled in a read-only editor and does nothing
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:164 (GradientStops, `onAdd`)
- scenario: `<GradientEditor readOnly …>`, or one inside `<ReadOnly>`, with two or more stops. `onAdd` is withheld only when `order.length < 2`, so `StopEditor` draws an enabled "Add stop" button. `Button` takes a read-only scope's hold only for buttons that hold a value, so nothing else disables it. Clicking it runs `insert`, whose `edits.step` is refused, and nothing happens. The Remove button next to it is correctly disabled through `removable`, which checks `props.readOnly`. Add should be disabled the same way.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: line
- cause: read-only checked for remove but not for add
- confidence: sure

## A press on the track during an open color pick is swallowed instead of finishing the pick and adding a stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:151 (GradientStops, `canInsert`; also `insert` at 120)
- scenario: pick a color for the selected stop in a native picker that stays open beside the page (the macOS color panel), then press bare track. The pick's edit is still open, so `canInsert` answers false and `onAddThumb` returns null. `trackRun` has already called `preventDefault` on the press, so the color input is not blurred by it either: no stop is added, and the pick stays uncommitted. Other ways out of a pick commit it first: the kind and blend-space switches call `picks.finish`, a press on another handle focuses it and so blurs the input, and `insert` itself blurs the position field to commit typed text. The track press should finish the pick and then insert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: insert settles a typed position but not a pending color pick
- confidence: likely

## Gradient handles take Alt, Ctrl and Meta arrow chords that belong to the page
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:184 (DragPoint `onKeyDown`)
- scenario: with a gradient handle focused, press Alt+ArrowLeft (browser Back on Windows and Linux) or Cmd+ArrowLeft (Back on macOS). `arrowMove(e.key, e.shiftKey)` ignores the other modifiers, so the handler prevents the default and commits a one-pixel move of the gradient, an unwanted undo entry. The kit's `Slider` (`thumbKeys.ts`: "A chord with Alt, Control or Meta is the page's shortcut") and `RangeEdgeHandle` both return early on these chords, so the stop handles and the geometry handles of one gradient answer the same chord differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: line
- cause: missing modifier check
- confidence: sure

## Delete and Backspace with Ctrl, Alt or Meta held remove a gradient stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:217 (GradientStopTrack `onKeyDown`)
- scenario: with a stop's handle focused and three or more stops, Cmd+Backspace, Ctrl+Delete or any other shortcut on those keys removes the stop and prevents the default, because the handler tests only `event.key`. The `Slider` inside the same wrapper leaves Alt, Ctrl and Meta chords to the page, and `BandEditor`'s Delete (`bandKey`) refuses them too.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: line
- cause: missing modifier check
- confidence: sure

## Tabbing through the position field moves a stop whose offset lies outside 0..1
- where: packages/ui/src/components/GradientEditor/StopEditor.tsx:57 (StopEditor, position `onChange`)
- scenario: a gradient has a stop at offset 1.2, which the type accepts and the track is tested to draw. The field reads 120%. Focus it and leave without typing: React Aria's blur commit clamps to `maxValue={1}` and calls `onChange(1)`. The guard compares `shown(1)` with `shown(1.2)`, sees a difference, and commits the stop to 1, changing the colors drawn across the whole last span. The guard exists so that leaving the field untouched is not an edit, but it only covers rounding, not clamping.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/StopEditor.tsx
- size: function
- cause: blur clamp mistaken for a typed value
- confidence: likely

## On a curved track the checker is cut off at the box while the ramp over it is not
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:20 (CheckerBand)
- scenario: the editor's track lies along an `Along` shape that runs along the edge of its box, with a translucent stop. The ramp is stroked in an SVG with `overflow: visible`, so half the band's thickness is painted outside the box. The checker is the background of a `div` at `inset: 0`, masked by a mask whose region is also 0–100% of that box, so it stops at the edge. The outer half of the band shows the panel through the translucent color rather than the checker, though the stylesheet says the checker is as thick as the ramp over it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/stopTrack.module.css
- size: function
- cause: checker painted by a box that does not cover the band's overflow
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

<!-- done: 7 findings, files read: 19 -->
