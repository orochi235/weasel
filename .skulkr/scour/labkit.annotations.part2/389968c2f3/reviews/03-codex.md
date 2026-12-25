## Projected vertices inherit the rounding error of the reported bounds
- where: packages/labkit/src/annotations/markReads.ts:51 (project)
- scenario: Add a line whose left and right endpoints are at fractions 0.10006 and 0.30004 and whose bounds span those endpoints. The rounded left and width add to 0.3001, so the right vertex is reported at 0.3001. Rounding the drawn right vertex directly gives 0.3000.
- evidence: read
- severity: low
- size: line
- cause: rounds the bounds before projecting vertices
- confidence: sure

## Scrolls inside a shadow root added after target attachment go unnoticed
- where: packages/labkit/src/annotations/targetChanges.ts:87 (useTargetChanges)
- scenario: A mounted target reveals a nested open-shadow scroller after loading data, keeping its own element and dimensions. The hook skips rediscovering scroll roots on later commits. Scrolling that new root never refreshes the target's shown window, so marks stay at the old offset.
- evidence: read
- severity: medium
- size: function
- cause: scroll roots are discovered only on first observation
- confidence: sure

## The Text tool cannot edit the label it creates in place
- where: packages/labkit/src/annotations/markTools.ts:53 (ANNOTATION_TEXT)
- scenario: Drag a text box and click the selected box with Text, which binds that click to enterTextEdit. The pane paints into a shared canvas, so the stock text preset leaves only its stub editor. The factory also stores annotation data with a title field, while the stub recognizes data.text. The click cannot open the label for typing.
- evidence: read
- severity: medium
- size: design
- cause: stock text editor wiring is incompatible with the annotation data and shared canvas
- confidence: sure

## Pasting plain text with Rectangle active creates an empty rectangle
- where: packages/labkit/src/annotations/markTools.ts:85 (insertFactories)
- scenario: Focus the pane with Rectangle active and paste ordinary plain text. The included text preset's content handler commits a text insert carrying the string. The custom factory uses the active rail tool to choose the mark kind and ignores the string, producing a rectangle sized to the clipboard text.
- evidence: read
- severity: medium
- size: function
- cause: the active rail tool overrides the kind of a separate ingestion request
- confidence: sure

## Wheel handoff skips scrollers inside open shadow roots
- where: packages/labkit/src/annotations/wheelScroll.ts:26 (deepestAt)
- scenario: Place a scrollable list inside an open shadow root in the annotation target, as supported by the target scroll watcher, and wheel over the list with a drawing tool active. Document hit testing sees the shadow host and the fallback walks only light-DOM children. The inner list receives no scroll, and an outer scroller can move instead.
- evidence: read
- severity: medium
- size: function
- cause: hit discovery and ancestor traversal stay in the light DOM
- confidence: sure

## Wheel handoff skips the final fractional distance in a scroller
- where: packages/labkit/src/annotations/wheelScroll.ts:21 (scrolls)
- scenario: At a browser zoom yielding fractional scroll offsets, leave half a CSS pixel before the bottom of an inner scroller, then wheel down. The one-pixel cutoff treats it as exhausted and can move its ancestor while leaving the inner content short of its end.
- evidence: read
- severity: low
- size: function
- cause: preflight treats reachable fractional offsets as exhausted
- confidence: likely

## Mark initialization and updates accept styles their mark cannot draw
- where: packages/labkit/src/annotations/types.ts:94 (AnnotationInit)
- scenario: Add a point with width 12 using the public API, or update that point with width 12. Get reports the stored value, yet the point painter always uses MARK_WIDTH in screen pixels. The selection palette already excludes width for points.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/types.ts, packages/labkit/src/annotations/markWrites.ts
- size: design
- cause: style fields are accepted independently of mark kind
- confidence: sure

## A child-only unmount can leave the overlay tracking a detached element
- where: packages/labkit/src/annotations/targetChanges.ts:116 (useAttachWatch)
- scenario: A target's instrument body conditionally removes its pane in an internal state update while keeping the same ref object and target declaration. The target-change hook only watches DOM changes while a ref is already empty. Clearing a previously filled ref therefore gets no mutation notification, and the overlay depends on a later unrelated render or resize notification to release the old registration.
- evidence: read
- severity: low
- size: function
- cause: ref watching only covers attachment from an empty state
- confidence: likely

## Wheel handoff scrolls ancestors through an overscroll containment boundary
- where: packages/labkit/src/annotations/wheelScroll.ts:47 (scrollUnder)
- scenario: Put an inner overflow:auto list with overscroll-behavior-y: contain inside a scrollable annotation target. With the list at its bottom, wheel down over it while a drawing tool holds the input box. The handoff walks up and scrolls the outer target, even though the list's containment prevents native scroll chaining.
- evidence: read
- severity: medium
- size: function
- cause: the ancestor walk ignores overscroll behavior
- confidence: sure

## Files read

packages/labkit/src/annotations/markPictures.ts
packages/labkit/src/annotations/markReads.ts
packages/labkit/src/annotations/markScenes.ts
packages/labkit/src/annotations/markShape.ts
packages/labkit/src/annotations/markTools.ts
packages/labkit/src/annotations/markWrites.ts
packages/labkit/src/annotations/options.ts
packages/labkit/src/annotations/overlay.fixture.tsx
packages/labkit/src/annotations/overlayCanvas.ts
packages/labkit/src/annotations/overlayOverlap.ts
packages/labkit/src/annotations/overlayPlacement.ts
packages/labkit/src/annotations/overlayTile.ts
packages/labkit/src/annotations/paint.ts
packages/labkit/src/annotations/paletteSelection.ts
packages/labkit/src/annotations/pasteMarks.ts
packages/labkit/src/annotations/preload.ts
packages/labkit/src/annotations/query.ts
packages/labkit/src/annotations/saveCapture.ts
packages/labkit/src/annotations/selectionStyle.ts
packages/labkit/src/annotations/staleness.ts
packages/labkit/src/annotations/store.ts
packages/labkit/src/annotations/svgNodes.ts
packages/labkit/src/annotations/targetChanges.ts
packages/labkit/src/annotations/toolBridge.tsx
packages/labkit/src/annotations/toolMap.ts
packages/labkit/src/annotations/types.ts
packages/labkit/src/annotations/useLabToolOptions.ts
packages/labkit/src/annotations/view.ts
packages/labkit/src/annotations/wheelScroll.ts

<!-- done: 9 findings, files read: 29 -->
