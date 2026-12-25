## Clipboard revival accepts ordinary non-annotation scene nodes
- where: packages/labkit/src/annotations/pasteMarks.ts:18 (isMark)
- scenario: Copy a rectangle from another canvas whose node data uses `kind: 'rect'` for its own shape. Paste into an annotation pane and it becomes a lab mark because the reviver tests only the shared kind name, then supplies the target and layer itself.
- evidence: read
- severity: medium
- size: design
- cause: ambiguous clipboard type discriminator
- confidence: sure

## Removing a position value leaves dependent marks looking current
- where: packages/labkit/src/annotations/staleness.ts:31 (isMarkStale)
- scenario: An instrument passes `positionValues: { from: 'New York' }` for a route, then omits the whole entry when it clears the route. A mark made on the old route stays current because the comparison walks only current keys. A previously recorded value that disappears has changed.
- evidence: read
- severity: medium
- size: line
- cause: comparison enumerates live values only
- confidence: sure

## Position snapshots change when the instrument mutates an object in place
- where: packages/labkit/src/annotations/staleness.ts:19 (seenPosition)
- scenario: An instrument supplies a JSON-compatible array of positions under one positionValues key and later pushes a waypoint into that array. The mark's snapshot holds the same array and changes with it, so the mark still appears current after the route moves.
- evidence: read
- severity: medium
- size: function
- cause: shallow snapshot of nested values
- confidence: sure

## A diagonal wheel loses the axis that only an ancestor can scroll
- where: packages/labkit/src/annotations/wheelScroll.ts:38 (scrollUnder)
- scenario: Wheel diagonally on a horizontal scroller inside a vertically scrolling panel. The inner element consumes X, the loop returns, and preventDefault discards Y even though the panel can scroll vertically.
- evidence: read
- severity: medium
- size: function
- cause: first-axis success stops traversal for both axes
- confidence: sure

## Wheel forwarding skips scroll containers inside shadow DOM
- where: packages/labkit/src/annotations/wheelScroll.ts:38 (scrollUnder)
- scenario: A target custom element contains a vertical scroller in its open shadow root. Wheels on the annotation input reach the host from document hit testing, then look only at light-DOM children and parentElement. The visible internal scroller stays still.
- evidence: read
- severity: medium
- size: function
- cause: traversal stays outside shadow roots
- confidence: sure

## Geometry fallback can scroll the wrong overlapping child
- where: packages/labkit/src/annotations/wheelScroll.ts:26 (deepestAt)
- scenario: With pointer events disabled on the target, two positioned scrollers overlap and the first sibling has the higher z-index. The fallback picks the later sibling by DOM order, so the hidden scroller moves and the visible one stays put.
- evidence: read
- severity: low
- size: function
- cause: DOM order assumed to be paint order
- confidence: sure

## Scroll listeners miss shadow roots mounted after the target
- where: packages/labkit/src/annotations/targetChanges.ts:87 (useTargetChanges)
- scenario: A target retains its wrapper element while a later render adds a web component with a scroller in an open shadow root. Even after that render, the wrapper's saved size entry causes the effect to skip discovery. The internal scroll does not reach the wrapper and the annotation camera keeps the previous offset.
- evidence: read
- severity: medium
- size: function
- cause: shadow roots discovered once per target element
- confidence: sure

## Removing either of two nested targets drops the shared scroll listener
- where: packages/labkit/src/annotations/targetChanges.ts:80 (useTargetChanges)
- scenario: Two nested annotation targets discover the same open shadow root. Their identical capture registrations deduplicate in the DOM. Removing the inner target unregisters the callback from that root, leaving the outer target unable to follow scrolls in it.
- evidence: read
- severity: medium
- size: function
- cause: shared event registrations removed per target
- confidence: sure

## Vertex projection rounds bounds before placing vertices
- where: packages/labkit/src/annotations/markReads.ts:51 (project)
- scenario: On a large canvas, read a line with a start fraction of 0.12344 and width fraction of 0.23454. The endpoint at 0.35798 should read as 0.3580, but placing it in the separately rounded bounds yields 0.3579. The API reports an endpoint displaced from the painted line.
- evidence: read
- severity: low
- size: line
- cause: intermediate rounding before projection
- confidence: sure

## A restored mark on an undeclared target cannot be moved despite having a saved content box
- where: packages/labkit/src/annotations/store.ts:130 (fitted)
- scenario: Save a trial with a mark on a 200 by 100 target, then restore it while the instrument no longer declares that target. Query still projects the mark using the scene's saved dimensions. Updating its fraction throws for missing content because the fresh store's last-known target map is empty and the write never falls back to the saved scene box.
- evidence: read
- severity: medium
- size: function
- cause: restored dimensions used for reads only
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

<!-- done: 10 findings, files read: 29 -->
