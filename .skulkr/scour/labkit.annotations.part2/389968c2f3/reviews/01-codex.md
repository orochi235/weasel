## Mark reads round the bounding box before reconstructing vertices
- where: packages/labkit/src/annotations/markReads.ts:55 (project)
- scenario: A stroke vertex at x=0.14996 inside bounds with x=0.100049 and width=0.099998 should read as 0.1500. Reconstructing from the rounded x=0.1000 and width=0.1000 moves the vertex below the rounding threshold, so it reads as 0.1499.
- evidence: read
- severity: low
- size: line
- cause: premature rounding of reconstruction inputs
- confidence: sure

## A nested scroller consumes both axes when it can only scroll one
- where: packages/labkit/src/annotations/wheelScroll.ts:52 (scrollUnder)
- scenario: A diagonal trackpad gesture over a horizontal scroller in a vertical pane moves the inner scroller horizontally and discards the vertical delta. The outer pane can scroll vertically, but the first successful axis ends the walk and the overlay cancels native scrolling.
- evidence: read
- severity: medium
- size: function
- cause: early return after either axis scrolls
- confidence: sure

## Text marks cannot enter the canvas text editor
- where: packages/labkit/src/annotations/markTools.ts:92 (insertFactories)
- scenario: Drag out a text mark and click its selected body with the text tool. The tool calls the standard text editor, which recognizes nodes with a string data.text. The factory makes a mark with neither data.text nor an adapter to read and write title, so the edit does not open.
- evidence: read
- severity: medium
- size: design
- cause: annotation title and text editor data contracts differ
- confidence: sure

## Plain-text paste with the text tool creates an empty label
- where: packages/labkit/src/annotations/markTools.ts:92 (insertFactories)
- scenario: Paste “Check this edge” from a text editor into the focused annotation pane with Text active. The text preset's content handler commits a text insert carrying extras.text. The annotation factory creates a text mark without copying that string to title, so only the untitled box appears.
- evidence: read
- severity: medium
- size: line
- cause: factory discards text insert payload
- confidence: sure

## Newly mounted shadow scrollers never trigger a target refresh
- where: packages/labkit/src/annotations/targetChanges.ts:87 (useTargetChanges)
- scenario: A target retains its outer element and size while an instrument switches to a tab that mounts a scroller inside a new open shadow root. Even if the trial rerenders, the target is already in sizes and the new root is skipped. Its scroll events do not escape the root, so shown remains stale and marks no longer track the picture.
- evidence: read
- severity: medium
- size: function
- cause: scroll roots collected only when the outer element attaches
- confidence: sure

## Wheel handoff skips scroll containers inside open shadow roots
- where: packages/labkit/src/annotations/wheelScroll.ts:40 (scrollUnder)
- scenario: Mark up a target whose web component contains its scrollable picture inside its open shadow root. The document hit test resolves to the host, and the parent walk starts there and goes outward. The inner scroller stays put while an outer scroller can move.
- evidence: read
- severity: medium
- size: function
- cause: hit testing never descends into shadow roots
- confidence: sure

## Explicit undefined and an omitted position value disagree about staleness
- where: packages/labkit/src/annotations/staleness.ts:39 (isMarkStale)
- scenario: Make a mark when the target supplies positionValues.from as a selected item, then clear the item. A target returning { from: undefined } makes the mark stale, while returning {} leaves it current. The target contract says undefined is compared with nothing and names null as the representation of an absent value to track.
- evidence: read
- severity: low
- size: line
- cause: comparison enumerates undefined values that snapshots omit
- confidence: sure

## Hit tests and marquees use rounded geometry
- where: packages/labkit/src/annotations/store.ts:153 (createMarkStore.hitTest, createMarkStore.within)
- scenario: On a 4,000-unit image, a mark starts at fraction 0.25004. A hit at 0.25002 with zero tolerance is outside its stored bounds but is accepted after the left edge rounds to 0.2500. A marquee ending between the actual and rounded right edge can likewise include a mark it clips. These decisions should use the stored geometry and round the returned annotations.
- evidence: read
- severity: low
- fix: packages/labkit/src/annotations/markReads.ts
- size: function
- cause: display projection reused for spatial predicates
- confidence: sure

## Add accepts style fields that the chosen mark cannot draw
- where: packages/labkit/src/annotations/types.ts:86 (AnnotationInit)
- scenario: A host can add a point specifying width: 8 or a rectangle specifying fontSize: 24. The store retains and reports those settings even though the point uses a fixed screen stroke width and the rectangle uses no font. The add input can rule out these combinations by kind.
- evidence: read
- severity: low
- size: design
- cause: style fields shared across incompatible mark kinds
- confidence: sure

## A wheel can move an ancestor before a nested scroller reaches its end
- where: packages/labkit/src/annotations/wheelScroll.ts:21 (scrolls)
- scenario: A browser reports scrollTop 99.5 in an inner pane with a 100-pixel scroll range. A downward wheel should bring the pane to 100, but the one-pixel cutoff skips it and passes the event to the outer scroller, leaving the last half pixel unreachable through the overlay.
- evidence: read
- severity: low
- size: function
- cause: fractional remaining scroll range treated as exhausted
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
