# Findings: `ui.components.GradientEditor`

## A stop whose color `parseColor` cannot read (`var(--accent)`, `currentColor`) makes the whole editor throw while rendering
- where: packages/ui/src/components/GradientEditor/stopTrack.tsx:28 (stopTrack); the same throw at packages/ui/src/components/GradientEditor/GradientStops.tsx:126 (insert) and :236 (onAddThumb)
- scenario: `<GradientEditor value={{ kind: 'linear-gradient', …, stops: [{ offset: 0, color: 'var(--accent)' }, { offset: 1, color: '#fff' }] }} />` → `stopTrack` runs in a `useMemo` during render, `colorSampler` parses every stop with `parseColor`, which throws "unrecognized color", so the surrounding React tree goes down. `GradStop.color` is a plain `string`, `ColorRamp` documents a `var()` as a legal stop color, and every other reader in this editor copes (`StopFace` hands it to CSS, `ColorField` shows an unreadable color as black). A user reaches it through `PaintInput`: a solid of `var(--accent)` switched to Linear seeds a gradient whose first stop is that string (`gradientKind.seed` → `twoStopRamp`). The track should fall back (the CSS ramp, or a stand-in color) and the editor should stay usable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/stopTrack.tsx, packages/ui/src/components/GradientEditor/GradientStops.tsx
- size: function
- cause: throwing color parser called in render on an open string field
- confidence: sure

## Gradient (and mesh) handles take arrow keys pressed with Alt, Ctrl or Meta
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:185 (DragPoint onKeyDown)
- scenario: focus a gradient handle (a press focuses it) and press Alt+Left (browser Back on Windows/Linux), Cmd+Left, or an app's Ctrl/Alt+arrow shortcut → `arrowMove` looks only at the key and Shift, so the handle moves a pixel, an undoable edit is committed, and `preventDefault` swallows the shortcut. The stop handles in the same editor refuse such chords (`Slider/thumbKeys.ts:36`: "A chord with Alt, Control or Meta is the page's shortcut"), as `useSpanSeek` does.
- evidence: read
- severity: medium
- size: line
- cause: missing modifier check
- confidence: sure

## Delete or Backspace with a modifier removes the focused stop
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:217 (GradientStopTrack onKeyDown)
- scenario: with a stop's handle focused and three or more stops, press Cmd+Backspace, Ctrl+Delete or Alt+Backspace (bound by the app or page to something else) → the handler tests only `event.key`, removes the stop and prevents the default, so the dispatcher never hears the chord. The slider's own keys on the same element leave Alt/Ctrl/Meta chords to the page.
- evidence: read
- severity: low
- size: line
- cause: missing modifier check
- confidence: sure

## A registered or mesh editor is not told the owner changed, so an edit begun on one paint lands on the next
- where: packages/ui/src/components/GradientEditor/GradientEditor.tsx:152 (renderBody, `<Editor …>`)
- scenario: `<GradientEditor owner="a" value={meshA}>`, start dragging a corner's opacity, then the host switches to `owner="b" value={meshB}` (same patch count) mid-drag, as an undo or a selection change does → `owner` goes only to `GradientStops`; `<Editor>` gets neither it nor a key, so `MeshEditor`'s edit finds its corner part still present, stays open, and the next move and the release write A's drag into B through B's callbacks, with no `onCancel` to A. For a stop gradient the same sequence ends A's edit (tested in `GradientStops.editProtocol.test.tsx`). `PaintInput` passes `owner={subject}`, so it is reachable there.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/GradientEditor.tsx, packages/paint-kinds/src/paintKindEntry.ts, packages/ui/src/components/MeshEditor/MeshEditor.tsx
- size: function
- cause: owner dropped on the registered-editor path
- confidence: sure

## A position typed for one owner's stop commits to the next owner's
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:157 (StopEditor `key={selected}`)
- scenario: type `30` in the position field of stop 1 (at 0%) and, before blur, have the host change `owner` and `value` to another gradient whose selected stop has the same index and offset (stop 1 at 0% is the usual case) → the `StopEditor` key is the stop index alone, so the field stays mounted; React Aria reformats its text only when the number changes, so the draft survives and the next blur or Enter runs `onOffsetChange` against the new owner's stops. `owner` is documented to end the previous owner's stop edit, and `edits.end()` cannot, because the draft lives in the field until it commits.
- evidence: read
- severity: low
- size: function
- cause: field keyed by stop index, not by owner
- confidence: likely

## "Add stop" stays live in a read-only editor and does nothing
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:164 (GradientStops, `onAdd`)
- scenario: `<GradientEditor readOnly value={…} />` → Remove is disabled, since `removable` covers `readOnly`, but `onAdd` is withheld only for fewer than two stops and `Button` has no read-only state of its own. Add stop therefore looks and announces as enabled; pressing it runs `insert`, whose `edits.step` is refused, and nothing happens. It should be disabled as Remove is.
- evidence: read
- severity: medium
- size: line
- cause: hold not applied to one of two sibling actions
- confidence: sure

## A press on the track is dropped while a stop's color pick is still open
- where: packages/ui/src/components/GradientEditor/GradientStops.tsx:151 (`canInsert`) and :121 (insert)
- scenario: pick a color for a stop in a picker that stays open beside the page (the macOS color panel in Safari or Firefox), then press bare track to add a stop → the pick's edit is still open, so `canInsert` answers false and the press is refused. The slider has already prevented the press's default, so the color input is not blurred either, and pressing again does the same. The kind and blend-space switches handle this state by committing the pick first (`picks.finish`), and `insert` itself commits a typed position first; only an open pick is left out.
- evidence: read
- severity: low
- size: function
- cause: open color pick not settled before an insertion
- confidence: likely

## A disabled editor dims its controls twice
- where: packages/ui/src/components/GradientEditor/GradientEditor.module.css:12 (`.root[data-disabled] .body`)
- scenario: `<GradientEditor disabled …>` → `.body` gets `opacity: 0.5` and the disabled filter, and `holdScope` also disables every control inside, each of which applies its own: `Slider` root, `ColorField` `.color`, the position field's `.frame`, the buttons. The opacities multiply, so the track, swatch, field and buttons draw at 25% while plain text in the body draws at 50%, far fainter than any other disabled control.
- evidence: read
- severity: low
- size: line
- cause: disabled dimming applied by both container and children
- confidence: sure

## A held handle swallows the arrow keys it refuses
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:187 (DragPoint onKeyDown)
- scenario: a read-only `GradientHandles` (or one disabled with a reason, which stays focusable) with a handle focused, arrow key pressed → `preventDefault` runs before `edits.begin` refuses, so nothing moves and the page cannot scroll by the key. A read-only `Slider` attaches no key handler and a read-only timeline lane deliberately leaves the key to the page, so the stop handles and the geometry handles of one gradient answer differently.
- evidence: read
- severity: low
- size: line
- cause: default prevented before the hold is checked
- confidence: sure

## A radial gradient's center cannot be grabbed where its radius handle covers it
- where: packages/ui/src/components/GradientEditor/GradientHandles.tsx:62 (GradientHandles, `useOverlayDrags(value.kind === 'linear-gradient')`)
- scenario: a radial gradient whose radius is a pixel or two on screen (a small radius, or any one zoomed far out) → the radius circle is drawn last, right over the center's, and presses go to the topmost element, so a press exactly on the center point changes the radius. Overlapping linear endpoints are told apart by which is nearest the press; radial handles are left out of that rule, so the center can be moved only by keyboard or by the sliver left showing.
- evidence: read
- severity: low
- size: line
- cause: nearest-handle pick enabled for one kind only
- confidence: likely

## Inside a shadow root, a late commit pulls focus back from where the user moved it
- where: packages/ui/src/components/GradientEditor/useFocusAfterCommit.ts:64 (useFocusAfterCommit, the `focusin` listener)
- scenario: the editor and another field share one shadow root, and the host applies commits asynchronously. Add or remove a stop, then focus the other field before the new value arrives → a `focusin` whose `relatedTarget` is in the same shadow tree does not leave that tree, so the listener on `ownerDocument` never hears it, `pending` is kept, and the arriving value focuses the stop's handle. In the light DOM the pending landing is dropped, as the tests require. Listening on `getRootNode()` as well would match `removeThrough`, which already reads focus from the shadow root.
- evidence: read
- severity: low
- size: function
- cause: listener on the document rather than the root node
- confidence: likely

## Inside a shadow root, pressing coincident linear endpoints ignores which one is focused
- where: packages/ui/src/components/GradientEditor/handleOverlay.tsx:69 (nearestHandle)
- scenario: `from` equal to `to`, the overlay in a shadow root, "Gradient start" focused, then a press on the shared point → the tie is meant to go to the focused handle, but `element.ownerDocument.activeElement` is the shadow host there and never equals a handle, so the last one offered ("Gradient end") is always dragged.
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

<!-- done: 12 findings, files read: 19 -->
