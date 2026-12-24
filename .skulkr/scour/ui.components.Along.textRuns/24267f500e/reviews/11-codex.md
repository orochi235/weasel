## Mixed percentage and pixel gaps collapse to zero
- where: packages/ui/src/components/Along/useItemLengths.ts:126 (gapPx)
- scenario: A curved row uses column-gap: calc(5% + 4px) for responsive spacing. The computed value still contains a percentage, so it arrives as a calc expression. The suffix check misses it and cssPx parses no leading number. The items touch and the scroll range omits the intended gaps.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only bare percentages and leading numeric lengths are resolved
- confidence: sure

## A drag reaching an in-flight wheel target can leave the glide running
- where: packages/ui/src/components/Along/useRunScroll.ts:98 (scrollTo)
- scenario: A scroll moves by wheel, then a press stops the glide and begins dragging. Another wheel event during the held drag sets a glide target at the scroll boundary. The pointer then moves far enough to reach the same boundary. The jump returns early because the target already matches, so the displayed offset continues easing instead of following the drag immediately.
- evidence: read
- severity: low
- fix:
- size: function
- cause: equality uses the destination even for immediate moves
- confidence: sure

## Center overflow bends labels off their straight extensions
- where: packages/ui/src/components/Along/runText.ts:255 (lay)
- scenario: A centered overflowing row on a circular arc places its outer items on straight tangents. The text renderer projects their baselines back onto the extended circle and samples with 'follow' independently of item placement, so their labels can shift away from their buttons and curve around the circle. The labels should follow the same straight extensions as their items.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunRow.tsx
- size: design
- cause: item placement and text placement use different end-extension policies
- confidence: sure

## A nested slot host activated in place can leave its slots in the outer row
- where: packages/ui/src/components/Along/runSlots.ts:143 (useRunSlotHost)
- scenario: A child commits a data-run-host boundary on an existing wrapper around already keyed items, with no child-list or key mutations and no change in their sizes. The outer host's observer ignores the boundary attribute, leaving the outer row allocating and publishing positions for slots that slotItems now assigns to the inner host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: observer omits an attribute used by the membership selector
- confidence: sure

## Tab rules bridge gaps between disconnected path segments
- where: packages/ui/src/components/Along/runBend.ts:30 (runStretchD)
- scenario: Tabs follow a path made from two separated straight segments, such as M 0 30 L 80 30 M 140 30 L 220 30. The rule samples both segments into one polyline and draws a line through the 60 px pen lift. The run band uses separate SVG subpaths and leaves that gap empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sampling discards pen lifts
- confidence: sure

## CSS direction changes can leave a curved row reading in the old order
- where: packages/ui/src/components/Along/useRowRun.ts:18 (useInlineDirection)
- scenario: A consumer switches a wrapper class whose CSS sets direction: rtl while keeping the same memoized curved tab list beneath it. The native computed direction changes without a row commit. The document observer watches dir alone, so the row keeps its LTR placements and horizontal scroll direction until some unrelated row update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observes HTML direction attributes only
- confidence: sure

## Center-overflow tabs get a curved bevel on a straight extension
- where: packages/ui/src/components/Along/runSlots.ts:165 (useRunSlotHost)
- scenario: A slot host sets overflow: 'center' on an arc and a slot center lies beyond the end. The slot is drawn on the tangent, but the inside side follows the arc beyond that end and can report top. A straight extension should use the straight-run bottom default.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/useRunRow.tsx, packages/ui/src/components/Along/runBend.ts
- size: function
- cause: inside calculation ignores the chosen overflow geometry
- confidence: sure

## A label's explicit text fill can leave both copies visible
- where: packages/ui/src/components/Along/runText.module.css:2 ([data-run-text-hides])
- scenario: A styled curved tab label sets WebkitTextFillColor on its inline style. The attribute rule cannot override that declaration, so the original straight glyphs stay visible beneath the bent SVG glyphs. The copy also uses currentColor even when the explicit fill is a different color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runText.ts
- size: function
- cause: copy and masking assume the default text fill
- confidence: sure

## Files read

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

<!-- done: 8 findings, files read: 13 -->
