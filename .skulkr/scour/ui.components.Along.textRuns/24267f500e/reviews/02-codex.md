## Pointer moves from different targets or pointers are merged in the trace
- where: packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)
- scenario: Move directly from one slider-band element to another, or move two touches over the same element with move logging enabled. Equal display names merge the moves into one line with the first event's pointer detail, so the trace loses the target or pointer transition.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: move coalescing compares display labels alone
- confidence: sure

## The event log leaves pending claim checks after teardown
- where: packages/ui/src/components/Along/lab/useEventLog.ts:82 (useEventLog)
- scenario: Unmount the trace or change its enabled event groups after an event was captured but before the next timer task. The timer still retains the event and can call the log state setter after its listener was torn down.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: untracked timeout handles
- confidence: sure

## The lab lists controls that Tab skips
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: Put a button in a disabled fieldset or an inert subtree, or put several named radio inputs in the root. The diagnostic can list the disabled or inert button and every radio even though Tab skips the button and enters the radio group at one stop.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: local candidate filter omits native focus rules
- confidence: sure

## Fractional station counts leave the final station short of the endpoint
- where: packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack)
- scenario: Render the lab with a station count of 3.5. Array.from creates three stations but the calculation divides by 2.5, so the last station is at 0.8 instead of the run end.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: count rounded by allocation only
- confidence: sure

## Nested curved rows draw their labels twice
- where: packages/ui/src/components/Along/runText.ts:72 (bendText)
- scenario: Place a curved radio group inside a curved bar item. The outer pass skips the inner text while walking the bar item, then reaches the radio items directly through its root-wide selector. Both rows copy the same text nodes along different runs, and either pass can remove the hide marker while the other still has a copy.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: text discovery does not stop at the owning row
- confidence: sure

## A wrapped label is redrawn as one line
- where: packages/ui/src/components/Along/runText.ts:75 (bendText)
- scenario: Constrain a curved tab label containing one text node so that its words wrap. The DOM keeps both lines for sizing, but bending takes their union rectangle and puts the full string on one textPath centered in it. The visible text overflows the reserved width and loses the line break.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: one path per text node instead of per laid-out line
- confidence: sure

## Curved text keeps stale geometry after child-only style changes
- where: packages/ui/src/components/Along/runText.ts:49 (useRunText)
- scenario: Change a label's padding or font size through a child state change while its fixed-size item and text node stay the same. The original text's baseline moves without a row commit or font load, and the observer ignores the class or style mutation. The visible SVG copy stays at its old baseline.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: redraw observation excludes layout-affecting attributes
- confidence: sure

## Curved text can point backward on a tightly curved track
- where: packages/ui/src/components/Along/runText.ts:182 (lay)
- scenario: Put a wide label on a small circular run so that the sampled reach extends more than a half lap to either side. The endpoints then have the opposite ordering from the tangent at the label's center. The endpoint test chooses a path direction that makes the glyphs at the label center face backward.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: global chord used to infer local reading direction
- confidence: sure

## A replaced slot stops reporting height-only resizes
- where: packages/ui/src/components/Along/runSlots.ts:139 (useRunSlotHost)
- scenario: A child replaces a slot element in its own commit with a new element of the same key, width and height. The mutation callback sees equal keys and thickness, so no host render runs the resize subscription reconciliation. If the replacement later grows taller while keeping its width, the host can keep the old thickness and leave its rule or hint in the wrong place.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: resize subscriptions refreshed only on host commits
- confidence: sure

## Padding and border changes can leave measured item widths stale
- where: packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)
- scenario: A curved row item increases its horizontal padding from a descendant commit or a CSS state change while its content-box width stays fixed. Its offsetWidth grows, but the content-box ResizeObserver does not fire. Neighbor placement and overflow still use the old width.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: observer watches a different box from the measurement
- confidence: sure

## An ancestor direction change leaves a memoized curved row in its old order
- where: packages/ui/src/components/Along/useRowRun.ts:10 (useInlineDirection)
- scenario: Change an enclosing element from dir=ltr to dir=rtl without rerendering the row, for example by updating an ancestor around stable children. The browser changes the computed direction immediately while placement continues using the prior direction until an unrelated row commit.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: direction sampled only during local commits
- confidence: sure

## A partially overhanging slot can report the wrong inside edge
- where: packages/ui/src/components/Along/runBend.ts:19 (insideOf)
- scenario: On a clockwise arc ending at 89 degrees, scroll a slot so its center is just beyond the end at 92 degrees while part of it remains on the arc. The slot follows the arc and turns upright at its actual center. The inside-edge calculation checks the unturned endpoint and reports the opposite edge.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runSlots.ts
- size: function
- cause: upright flag taken from the clamped station
- confidence: sure

## Cancelling a row drag leaves explicit pointer capture held
- where: packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)
- scenario: Drag past the threshold, switch focus away from the window while the button remains down, and return with the pointer still held. The session cancels on blur, but it was opened without capture and the hook acquired capture independently. Teardown removes the session listeners without releasing the row's capture, so subsequent pointer events may still target the row until implicit release.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: capture acquired outside the session that owns teardown
- confidence: sure

## Horizontal trackpad scrolling loses its direction when there is vertical drift
- where: packages/ui/src/components/Along/useRunScroll.ts:107 (useRunScroll)
- scenario: On a left-to-right row at a nonzero offset, swipe horizontally with deltaX=30 and deltaY=-1. The row moves 1 px in the opposite direction and consumes the event because any nonzero vertical value replaces the horizontal movement.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: axis selection based on truthiness
- confidence: sure

## Pinch-to-zoom over an overflowing row can scroll the row and block browser zoom
- where: packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)
- scenario: Pinch on a trackpad over a row whose offset can still increase. A browser that delivers pinch as a cancelable Ctrl+wheel event sends a vertical delta. The row interprets it as scrolling and prevents the browser's default zoom.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: zoom-modified wheel handled as plain scroll
- confidence: sure

## A nested overflowing row can scroll both rows with one wheel event
- where: packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)
- scenario: Put an overflowing curved radio group inside an overflowing curved bar, with both rows away from their end. Wheel over a radio. The inner row handles and prevents the event, but it bubbles to the outer row whose listener also scrolls.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: wheel handler ignores an already claimed event
- confidence: sure

## A nested scrolling row opens competing pointer sessions
- where: packages/ui/src/components/Along/useRunScroll.ts:124 (useRunScroll)
- scenario: Press an item in an overflowing curved row nested in another overflowing curved row. Both roots see the capture phase press and open sessions for the same pointer. Moving past the threshold can scroll both and make both request capture even though the press landed in the inner row.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: function
- cause: pointer session eligibility includes inner row presses
- confidence: sure

## An active drag jumps if the run reverses underneath it
- where: packages/ui/src/components/Along/useRunScroll.ts:134 (useRunScroll)
- scenario: Begin dragging an overflowing row left to right, then reverse its shape direction before the next pointer move. The next move projects onto the new run but subtracts the original projection. A nearly stationary pointer can produce a large apparent travel, scroll to an end, and turn a press into a drag.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: drag baseline and current position use different runs
- confidence: sure

## The pointer band covers portions omitted from a sliced run
- where: packages/ui/src/components/Along/useRunRow.tsx:106 (RunBand)
- scenario: Give a scrolling row a run covering the middle half of a track and pass the original shape to RunBand. The invisible stroke intercepts clicks and touch gestures over both excluded quarters even though those regions have no row on them.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: hit path built from the entire shape
- confidence: sure

## A zero-length row can consume scrolling without moving any item
- where: packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)
- scenario: Give a bar with measured items a zero-radius arc, for example when its box is smaller than twice the inset. The row enables scrolling and can consume wheel events, although every spot is forced onto the same point and changing the offset cannot reveal an otherwise clipped item.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: scroll eligibility ignores zero-length geometry
- confidence: sure

## Percentage gaps are interpreted as pixel counts
- where: packages/ui/src/components/Along/useItemLengths.ts:97 (useRunGap)
- scenario: Set a 400 px curved bar's --bar-gap to 10%. The computed column gap is 10%, which cssPx parses as 10 px. The equivalent straight bar resolves it to 40 px and reaches its overflow threshold sooner.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: percentage gap parsed without its reference dimension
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

<!-- done: 21 findings, files read: 16 -->
