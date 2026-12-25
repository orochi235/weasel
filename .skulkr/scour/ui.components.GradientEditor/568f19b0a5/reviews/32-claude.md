# Findings: ui.components.GradientEditor

## A stop whose color `parseColor` cannot read crashes the whole gradient editor
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:28 (stopTrack)
- scenario: a gradient has a stop colored `var(--accent)` (or any CSS color `parseColor` does not read). `GradStop.color` is a `string`, `ColorRamp` documents `var()` colors, and `paintPreviewCss` checks for them. `GradientStopTrack` calls `stopTrack(drawn.ramp)` during render, and `colorSampler` / `plainSamples` throw `parseColor: unrecognized color`. The editor, and any panel holding it, unmounts. It should still draw the handles (`StopFace` already uses the CSS color directly) and fall back for the ramp, so the stop can be recolored. `sampleColorRamp` throws the same way in `insert` and `onAddThumb` (GradientStops.tsx:126 and :236).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: ramp sampled in render with no check that its colors can be read
- confidence: sure

## "Add stop" stays enabled in a read-only editor and does nothing
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:164 (GradientStops, `onAdd`)
- scenario: `<GradientEditor readOnly>` or one inside `<ReadOnly>`, with two or more stops. `onAdd` is withheld only when `order.length < 2`, and `StopEditor` disables the button only when `onAdd` is missing. A kit `Button` answers a read-only scope only when it holds a value, so this one stays enabled and focusable. A click reaches `insert`, where `edits.step` refuses it, so nothing happens. "Remove stop" beside it is disabled through `removable`, which does check `readOnly`. Add should be disabled too.
- evidence: read
- severity: medium
- size: line
- cause: `onAdd` does not check `readOnly`, as `removable` does
- confidence: sure

## Changing `owner` does not end an edit in a kind's own editor, so a mesh color edit carries on into the next paint
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:152 (renderBody)
- scenario: `PaintInput` passes `owner={subject}`. While a mesh corner's opacity is being dragged or its color picked, the subject changes to another mesh gradient. `<Editor value … />` gets neither `owner` nor a `key`, so the same `MeshEditor` keeps its open edit. The corner part still exists in the new mesh, so the next input and the commit write the old subject's color into the new subject's paint through the new callbacks, and the old owner never hears `onCancel`. `GradientStops` gets `owner` and ends its edit in the same situation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx, packages/ui/src/components/MeshEditor/MeshEditor.tsx, packages/paint-kinds/src/paintKindEntry.ts
- size: function
- cause: `owner` is not forwarded to the registered kind editor
- confidence: sure

## A position typed for one owner can be committed to the next owner's stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:157 (GradientStops, `key={selected}`)
- scenario: stop 1 is at 0% and the user types `30%` without committing. The `owner` then changes to another gradient whose stop at that index is also at 0%, as most first stops are; a canvas selection made on pointerdown renders before the field blurs. `StopEditor` is keyed by `selected` alone, so the `NumberField` stays mounted. Its value is 0 before and after, so React Aria keeps the typed text. On blur it commits 0.3 through `edits.step`, which now belongs to the new owner, so the wrong gradient changes. The pending text should end with its owner, as an open stop edit does.
- evidence: read
- severity: medium
- size: line
- cause: the stop editor's key leaves out `owner`
- confidence: likely

## A press on the track is ignored while a color pick is open
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:151 (GradientStops, `canInsert`; also `insert`, line 121)
- scenario: the user picks a color in a native picker that stays open beside the page (the macOS color panel in Safari or Firefox), then presses bare track to add a stop. The pick still holds `edits.active`, so `canInsert` answers false and no stop is added. The slider has already called `preventDefault` on the press, so the color input does not blur and the pick does not settle, and every later track press is ignored too. The kind and blend-space switches finish an open pick first (`picks.finish`), and `insert` settles a typed position first, but nothing settles the color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientStops.tsx, packages/ui/src/components/ColorField/usePickerClose.ts
- size: function
- cause: an open color pick is treated as a conflicting edit instead of being finished before the insert
- confidence: likely

## Delete or Backspace with Ctrl, Alt or Meta removes a stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:217 (GradientStopTrack, `onKeyDown`)
- scenario: a stop's handle has focus and the user presses Ctrl+Backspace, Cmd+Backspace or Alt+Delete. The handler checks only `event.key`, so it removes the stop and prevents the shortcut's default. The slider's own handler for the same focused handle (`onThumbKeyDown`) leaves every Alt, Control or Meta chord to the page.
- evidence: read
- severity: low
- size: line
- cause: modifier keys not checked
- confidence: sure

## Arrow chords with Alt, Ctrl or Meta move a gradient handle and block the page's shortcut
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:185 (DragPoint, `onKeyDown`)
- scenario: a gradient or mesh handle has focus after a drag and the user presses Alt+ArrowLeft or Cmd+ArrowLeft (browser Back), or an app shortcut on such a chord. `arrowMove(e.key, e.shiftKey)` ignores the other modifiers, so the handle moves by a pixel, the step is committed as an edit, and `preventDefault` stops the shortcut. `Slider` and `SpanStrip` both return early on these chords.
- evidence: read
- severity: low
- size: line
- cause: modifier keys not checked
- confidence: sure

## With a small radius on screen, a radial gradient's center handle cannot be pressed
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:62 (GradientHandles, `useOverlayDrags(value.kind === 'linear-gradient')`)
- scenario: a radial gradient is zoomed out, or its radius dragged down, until the radius is a few pixels on screen. The radius handle is drawn last and covers the center handle. The nearest-handle choice is on only for linear gradients, so a press exactly on the center point takes the radius handle, and dragging resizes the gradient instead of moving it. Overlapping linear endpoints already go to whichever is nearer the press.
- evidence: read
- severity: low
- size: line
- cause: nearest-handle choice limited to linear gradients
- confidence: sure

## Inside a shadow root, the focused one of two coincident endpoints is not preferred
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:69 (nearestHandle)
- scenario: a linear gradient's `from` and `to` coincide, the overlay is inside a shadow root, and "Gradient start" has focus. The tie is broken by `element.ownerDocument.activeElement`, which is the shadow host there and never the handle, so the press always takes "Gradient end". Outside a shadow root the focused start is taken. `removeThrough` in GradientStops.tsx reads `getRootNode().activeElement` for this reason.
- evidence: read
- severity: low
- size: line
- cause: `ownerDocument.activeElement` read instead of the root node's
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
