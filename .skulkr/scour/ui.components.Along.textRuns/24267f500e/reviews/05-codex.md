## The input trace lists buttons disabled by their fieldset in Tab order
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: Put a visible button outside the first legend of a disabled fieldset inside the trace root. Its own disabled property is false and its tabIndex is 0, so it appears in the trace even though Tab skips it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checks the disabled property instead of effective disabled state
- confidence: sure

## A fractional station count drops the final station
- where: packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack)
- scenario: Pass 3.5 as the lab's numeric stations setting. Array.from creates three stations, but the fractions divide by 2.5, so the last one is at 0.8 and the run's final endpoint is omitted. The same normalized count should govern both allocation and spacing.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array length and station spacing use different effective counts
- confidence: sure

## A partially visible item can get the wrong inside edge past an arc endpoint
- where: packages/ui/src/components/Along/runBend.ts:19 (insideOf)
- scenario: Scroll a radio along a bottom arc whose inward normal points up, until its center is more than 1% of the run before the start but part of its width still lies in the run. The row follows the arc for this item, but bendAt samples the clamped start twice and insideOf publishes bottom even though the bend faces the item's top.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bend sampling clamps away the path the item follows
- confidence: sure

## A wrapped text node is redrawn as a single line
- where: packages/ui/src/components/Along/runText.ts:75 (bendText)
- scenario: Give a curved item a width-limited label that wraps, or a single text node containing a newline under white-space: pre-line. The range returns the union of all line boxes, and lay renders the entire node on one SVG textPath through that union's center. The original lines become transparent and the copy collapses across them.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one range rectangle and one text path per text node
- confidence: sure

## Nested curved rows draw two copies of the inner labels
- where: packages/ui/src/components/Along/runText.ts:72 (bendText)
- scenario: Place an Along row inside custom content in an outer Along bar. The outer pass queries the inner items as well as its own. It bends the inner items' text along the outer track, while the inner hook makes a second copy of those same text nodes along the inner track.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: descendant scan ignores which row owns a run item
- confidence: sure

## In-place visibility changes leave bent copies missing or stale
- where: packages/ui/src/components/Along/runText.ts:49 (useRunText)
- scenario: A child of a curved bar item uses local state to remove hidden from an existing inline label. If the item has a fixed width and the row does not rerender, the text that was skipped while hidden becomes visible as straight DOM text. The attribute-only commit does not trigger a redraw.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observer ignores layout-affecting attribute changes
- confidence: sure

## A curve keeps its old direction after an ancestor changes dir
- where: packages/ui/src/components/Along/useRowRun.ts:11 (useInlineDirection)
- scenario: Toggle dir on an ancestor of a mounted curved bar whose React subtree stays memoized. The DOM inherits the new direction immediately, while the row still lays its items in the old direction until it happens to commit again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed direction is refreshed only on the hook's own commits
- confidence: sure

## A percentage column gap is measured as a pixel gap
- where: packages/ui/src/components/Along/useItemLengths.ts:97 (useRunGap)
- scenario: Style a 300px-wide row with column-gap: 10%. Its computed percentage is parsed as 10px, so items are spaced 10px apart instead of 30px and the overflow decision uses the smaller gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: numeric parsing drops the CSS percentage unit
- confidence: sure

## A zero-length run starts with every positive-width item hidden
- where: packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)
- scenario: Give a curved bar a zero-radius arc and enough items to exceed the 8px slack. At offset zero the hook places each item at the single point, but it still enables scrolling and assigns past clipping, so runRow.module.css hides every item instead of drawing the fallback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-length fallback handles position but leaves overflow clipping active
- confidence: sure

## A wheel gesture moves both nested scrolling rows
- where: packages/ui/src/components/Along/useRunScroll.ts:108 (useRunScroll)
- scenario: Put an overflowing curved control inside custom content in an overflowing curved bar. Wheel over the inner control while both have room to scroll. The inner listener changes its offset and calls preventDefault, but the event bubbles and the outer listener changes its offset too. The outer row should leave the claimed wheel gesture to the inner control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: wheel handler ignores defaultPrevented
- confidence: sure

## Dragging an inner curved row also starts an outer scroll
- where: packages/ui/src/components/Along/useRunScroll.ts:124 (useRunScroll)
- scenario: Put an overflowing curved control in custom content in an overflowing curved bar, with both tracks running in the same direction. A press on the inner item passes both capture handlers' containment checks. Both document sessions then process the same move and both rows scroll, although the drag started on the inner row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture handler checks containment without checking scroll ownership
- confidence: sure

## Canceling a scroll session can leave its pointer captured
- where: packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)
- scenario: Drag a curved row past the threshold, then blur the window while the pointer remains down. The routing session cancels and removes its listeners, but it was opened with capture disabled and the row captured the pointer directly. The browser can keep routing events to the row until pointer release because session teardown never releases that capture.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer capture bypasses the session that owns teardown
- confidence: sure

## A drag jumps across the gap of a nearly closed arc
- where: packages/ui/src/components/Along/useRunScroll.ts:191 (positionAt)
- scenario: On a 350-degree arc, drag smoothly clockwise through the five-degree midpoint of the missing ten-degree gap. Closed nearest switches between the two endpoints, so the position changes by about one full run length across a tiny pointer movement. A drag already following the end should keep its continuous past-end position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open-run projection ignores the drag's previous position
- confidence: sure

## Focus following a pending jump computes from two different offsets
- where: packages/ui/src/components/Along/useRunScroll.ts:162 (useRunScroll)
- scenario: With reduced motion, dispatch a 20px wheel scroll and synchronously focus a later item before React commits. On a 100px run, an item initially occupying 100..120 should now be visible at 80..100. The focus handler still sees the old spot and adds the already updated drawn offset, so it scrolls another 20px and leaves the item at 60..80.
- evidence: read
- severity: low
- fix:
- size: line
- cause: committed spots are adjusted by an offset updated before commit
- confidence: sure

## Padding changes can leave run measurements stale
- where: packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)
- scenario: Change the padding on a content-box-sized run item through a hover or focus rule. Its offsetWidth or offsetHeight changes while its observed content box stays the same. Item spacing and slot thickness stay stale until another event remeasures them, which can leave neighboring items overlapping.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observes the content box but measures the border box
- confidence: sure

## Bending a label can hide its generated text
- where: packages/ui/src/components/Along/runText.module.css:3 (data-run-text-hides rule)
- scenario: Give a curved label text such as Name and add an asterisk with its ::after content. Once the label's text is bent, the inherited transparent text fill also hides the asterisk. The text walker only copies DOM text nodes, so the asterisk disappears altogether.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/runText.ts
- size: function
- cause: glyph hiding also affects generated content that has no bent copy
- confidence: sure

## The event trace folds different pointers into a line labeled with the first pointer
- where: packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)
- scenario: Enable the move log and move two fingers on the same control. Consecutive pointermoves from different pointer IDs are folded by their target description alone, so the count rises on a line whose detail still names the first finger.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move folding omits pointer identity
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
