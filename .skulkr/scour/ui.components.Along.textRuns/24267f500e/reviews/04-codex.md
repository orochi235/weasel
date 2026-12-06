## The whole-circle preset stacks two editing handles at the same point
- where: packages/ui/src/components/Along/lab/trackGeometry.ts:57 (handlesFor)
- scenario: Load Whole circle, whose start and end are both 0°. The start and end nodes receive identical 14px hit boxes, so a normal pointer press cannot select them independently and the top handle hides the other. Both could lie on the same bearing at different radii, since specFromHandles ignores their distance from the center.
- evidence: read
- severity: low
- fix:
- size: function
- cause: coincident angle-handle positions
- confidence: sure

## The event trace merges moves from different active pointers
- where: packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)
- scenario: Move two touch contacts alternately over the slider band with move logging enabled. Both targets are described as "slider band", so the second pointer's moves increment a row that still displays the first pointer's ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move coalescing uses the display label as identity
- confidence: sure

## Tab-order readout includes controls inside disabled fieldsets
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: Pass a root containing a visible button inside a disabled fieldset, outside its first legend. The button's own disabled property is false, so the readout lists it even though Tab skips it. Descendants of an inert subtree similarly pass the filter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete effective focusability check
- confidence: sure

## An outer curved row redraws the labels of nested rows on its own track
- where: packages/ui/src/components/Along/runText.ts:72 (bendText)
- scenario: Put a curved radio group inside a custom item on a curved bar. The bar walks every descendant run item, including the radios, and inserts its own text copies on the bar's track. The radio group also inserts copies along its track. The closest-item test only prevents processing radio text during the outer item's iteration, so the labels can be drawn twice.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: text traversal ignores row ownership
- confidence: sure

## Wrapped labels are redrawn as a single line
- where: packages/ui/src/components/Along/runText.ts:76 (bendText)
- scenario: Give a curved row item a long text label in a width-constrained wrapping span. The range's bounding rectangle combines all line boxes. The hook hides the whole original and sends the entire string to one textPath at the combined center, losing line breaks and potentially running into adjacent items.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one bounding rectangle and textPath per text node
- confidence: sure

## Bent text keeps its old path after an independent layout change inside an item
- where: packages/ui/src/components/Along/runText.ts:49 (useRunText)
- scenario: A stateful child in a fixed-size curved item adds a class that changes its label's padding or font size. The row does not commit, the outer item's measured dimensions stay the same, and no text or child node changes. The SVG copy inherits the new styles but keeps its old path and baseline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: redraw observer ignores layout-affecting attribute changes
- confidence: sure

## Measurements miss padding and border changes that leave the content box alone
- where: packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)
- scenario: A child changes its padding through its own state while its content width stays fixed. The default ResizeObserver watches the content box, but read measures offsetWidth, which includes padding and borders. The row keeps spacing the item by its old width. The slot host's thickness watcher uses the same helper and can likewise miss a vertical padding change.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observing a different box from the one measured
- confidence: sure

## Changing an ancestor's dir can leave a mounted curved row in the old order
- where: packages/ui/src/components/Along/useRowRun.ts:10 (useInlineDirection)
- scenario: A locale switch updates a surrounding element's dir while its memoized row does not rerender and none of the item sizes change. The browser updates the computed direction immediately, but the hook only reads it on a row commit, so the item order and keyboard direction can stay stale.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed direction sampled only on commits
- confidence: sure

## A collapsed track hides its row and still claims scroll input
- where: packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)
- scenario: Set an arc's inset to the box's half-width or larger, which legitimately gives it radius zero. With ordinary nonzero item widths, the row enters scrolling mode, labels each item wholly past the zero-length viewport, and makes every item invisible and pointer-inert even though the flat placement branch puts them at the track point. Wheel input still changes the offset.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scrolling is enabled for a zero-length track
- confidence: sure

## Dragging through the small gap in an almost-closed arc jumps between the ends of the row
- where: packages/ui/src/components/Along/useRunScroll.ts:191 (positionAt)
- scenario: Drag an overflowing clockwise arc from 1° to 359° through its 2° gap. Two pointer positions just across the gap's bisector project to opposite ends. The open-track branch ignores the previous position, so a small step flips the inferred drag by nearly a full circumference and can send the scroll offset to the opposite limit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stateless nearest-end selection on open tracks
- confidence: sure

## Aborting a drag leaves the pointer captured until release
- where: packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)
- scenario: Start a drag and blur the window while the pointer is still down. The session aborts, but the root acquired capture directly through takePointer after opening with capture disabled. The session therefore skips releasing it during teardown, and the root can keep receiving retargeted pointer events until the browser releases capture.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pointer capture bypasses the session's ownership flag
- confidence: sure

## Wheel input scrolls both an inner and an outer curved row
- where: packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)
- scenario: Nest an overflowing curved control in an overflowing curved bar item and wheel over the inner control while both can scroll. The inner listener prevents the default but the event bubbles to the outer listener, which changes its own offset as well. At the inner boundary, delegation to the outer row would still be appropriate.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wheel handler ignores prior consumption
- confidence: sure

## Pinch-to-zoom over an overflowing row scrolls the row and blocks browser zoom
- where: packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)
- scenario: In a browser that delivers trackpad pinch as a cancelable Ctrl-wheel event, pinch over an overflowing bar while its offset can move. The handler treats the zoom delta as scrolling and prevents the browser's zoom.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zoom wheel events are treated as scrolling
- confidence: sure

## An item's inside edge is computed as if the arc were straight once its center passes an endpoint
- where: packages/ui/src/components/Along/runBend.ts:6 (bendAt)
- scenario: Scroll a slot row on a bottom arc until an item is still partly visible but its center is more than 0.01 run fractions beyond an end. Its placement continues around the arc, but both bend samples clamp to the same endpoint. The host consequently reports bottom as the inside edge where the continued arc can face the item's top.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runSlots.ts
- size: function
- cause: bend and orientation sampling disagree with beyond-end placement
- confidence: sure

## Invisible overflow items can still take pointer input through nested controls
- where: packages/ui/src/components/Along/runRow.module.css:20 (.item[data-clipped='past'])
- scenario: Scroll an item containing a nested curved control wholly off the row. The clipped item's opacity hides all its descendants, but the nested row's item class explicitly restores pointer-events:auto. Its invisible controls can still receive clicks where the outer row holds the clipped item.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant pointer styles override inherited hit-test suppression
- confidence: sure

## Horizontal trackpad scrolling can fall through to the page because of a tiny vertical delta
- where: packages/ui/src/components/Along/useRunScroll.ts:107 (useRunScroll)
- scenario: At offset zero on a left-to-right run, a rightward swipe reports deltaX 40 and deltaY -1. The negative vertical component wins, the requested offset clamps to zero, and the event is left unclaimed even though the horizontal movement could scroll the row by 40px.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: any nonzero vertical delta masks horizontal travel
- confidence: sure

## A closed SVG path loses drag continuity after enough laps
- where: packages/ui/src/components/Along/useRunScroll.ts:188 (positionAt)
- scenario: On an overflowing row laid along a short closed pathShape, drag continuously around its seam in the same direction for several laps. The path's open nearest only returns fractions in the original lap or an adjacent one. Once the drag reaches the end of that range, the returned position jumps back by a full lap despite the previous drag position being passed in.
- evidence: read
- severity: low
- fix: packages/geom/src/track/path.ts
- size: line
- cause: closed-path projection only considers one lap either way
- confidence: sure

## Files read

packages/ui/src/components/Along/lab/trackDraw.ts
packages/ui/src/components/Along/lab/trackGeometry.ts
packages/ui/src/components/Along/lab/useEventLog.ts
packages/ui/src/components/Along/onRun.module.css
packages/ui/src/components/Along/placeOnRun.ts
packages/ui/src/components/Along/rowRun.ts
packages/ui/src/components/Along/runBend.ts
packages/ui/src/components/Along/runRow.module.css
packages/ui/src/components/Along/runSlots.ts
packages/ui/src/components/Along/runText.module.css
packages/ui/src/components/Along/runText.ts
packages/ui/src/components/Along/useBoxShape.ts
packages/ui/src/components/Along/useItemLengths.ts
packages/ui/src/components/Along/useRowRun.ts
packages/ui/src/components/Along/useRunRow.tsx
packages/ui/src/components/Along/useRunScroll.ts

<!-- done: 17 findings, files read: 16 -->
