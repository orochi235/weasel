## Event log merges moves from different pointers
- where: packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)
- scenario: Two fingers move over the same control in succession while move logging is enabled. Both moves share a row labeled with the first pointer's ID. If the second move is prevented, the first pointer's row is marked claimed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: move coalescing ignores pointer identity
- confidence: sure

## Tab inspector lists controls disabled by their fieldset
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: A visible button inside a disabled fieldset has tabIndex 0 and its own disabled property is false. The inspector lists it even though Tab skips it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tests the button property instead of effective disabled state
- confidence: sure

## Tab inspector lists elements inside inert subtrees
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: A visible ordinary button inside a div marked inert has a client rect and tabIndex 0. The inspector lists it, but keyboard navigation skips the inert subtree.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing inert ancestor check
- confidence: sure

## Event log stays attached to the old element when its root is replaced
- where: packages/ui/src/components/Along/lab/useEventLog.ts:90 (useEventLog)
- scenario: A host replaces the logged element under the same ref object while keeping the same log groups. Capture listeners stay on the old element and the replacement produces no log entries. The same dependency issue prevents attachment when the ref is initially null and the element appears later.
- evidence: read
- severity: low
- fix:
- size: function
- cause: effect tracks ref identity instead of the attached node
- confidence: sure

## Wrapped labels lose their line breaks when drawn on a run
- where: packages/ui/src/components/Along/runText.ts:76 (bendText)
- scenario: Put a label that wraps onto two lines inside an Along tab. The range's bounding box covers both lines, but the hook hides both and sends the entire text node to one SVG textPath centered over the combined box.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: one path per text node instead of one per visual line
- confidence: sure

## Inner Along labels are drawn by both their row and the outer row
- where: packages/ui/src/components/Along/runText.ts:72 (bendText)
- scenario: Put a second Along control inside an item of an outer Along row, such as a toolbar item containing a segmented control. Both hooks discover the inner labels and create separate copies using their own run coordinates. Cleaning up either copy can also restore the original text while the other copy is still visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: run item discovery has no row boundary
- confidence: sure

## Canceling a row drag leaves its pointer captured
- where: packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)
- scenario: Drag a scrolling row far enough to capture the pointer, then start a primary drag with a different pointer type while the first pointer remains down. The second press cancels the first session, but its capture stays on the row until the browser releases it, since the session was opened with capture disabled and never told about the manual capture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: manual capture bypasses the session's capture bookkeeping
- confidence: sure

## An overfull zero-length run hides its items and cannot be dragged
- where: packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)
- scenario: Lay a row of ordinary nonzero-width buttons on a zero-length track. The row sends every button to the same point, but treats the row as scrollable and marks all buttons past the ends, hiding them. A drag has no length over which to change position.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/useRunScroll.ts
- size: function
- cause: overflow scrolling is enabled on a degenerate track
- confidence: sure

## A scrolling row takes over a drag intended for a nested scrolling row
- where: packages/ui/src/components/Along/useRunScroll.ts:124 (useRunScroll)
- scenario: Start a mouse drag on an overflowing inner Along control nested in an overflowing outer row. Both capture handlers accept the same press and create document-level sessions. Moving along both tracks can scroll both rows and make both sessions take capture for the same pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: capture handler checks containment without checking row ownership
- confidence: sure

## Dragging across an open arc's gap can jump by the entire track length
- where: packages/ui/src/components/Along/useRunScroll.ts:191 (positionAt)
- scenario: On an open 350-degree arc with overflow, drag through the middle of the 10-degree gap. The nearest endpoint switches from end to start between adjacent samples, so the row jumps by roughly one track length even though the pointer barely moved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: open-track drag samples ignore the previous position
- confidence: sure

## An overflowing tab can open its panel on the outside of the curve
- where: packages/ui/src/components/Along/runBend.ts:20 (insideOf)
- scenario: On a bottom arc, scroll until a wide tab's center is more than 1% beyond the track's start but its trailing edge is still on the track. Placement follows the extended arc and the tab is visible. Both bend samples clamp to the start, so insideOf returns bottom even where the tab's top still faces the bend.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/runSlots.ts
- size: function
- cause: inside-side sampling clamps positions that item placement extends
- confidence: sure

## Padding-only size changes leave measured slot widths and heights stale
- where: packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)
- scenario: A CSS rule increases padding on a fixed-content-size slot in response to hover or a stylesheet change without a host React render. The measured offsetWidth and offsetHeight change, but the default content-box ResizeObservers do not notify. Places use the old width and a tab rule can use the old row thickness.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: observers watch content boxes while measurements use border boxes
- confidence: sure

## Percentage row gaps are treated as pixel values
- where: packages/ui/src/components/Along/useItemLengths.ts:97 (useRunGap)
- scenario: Set a curved Bar's gap to 5% in a 400px-wide root. The computed columnGap is 5%, and cssPx returns 5. Placement and overflow calculations use a 5px gap instead of the resolved 20px.
- evidence: read
- severity: low
- fix:
- size: function
- cause: computed percentage is parsed as pixels
- confidence: sure

## Fractional station counts omit the arc's last station
- where: packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack)
- scenario: Supply a station count of 3.5. Array.from creates three stations, but their fractions are divided by 2.5, so the last station is at 0.8 instead of the end at 1.
- evidence: read
- severity: low
- fix:
- size: line
- cause: count is used in arithmetic before array length coercion
- confidence: sure

## Tab inspector counts every radio in a native radio group as a stop
- where: packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)
- scenario: Place two visible, enabled native radios with the same name in the inspected root and check the second. Both have tabIndex 0 and are listed, but sequential Tab navigation enters the group at the checked radio only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: individual tabIndex checks ignore native radio-group navigation
- confidence: sure

## A style-only change within an item leaves its bent label at the old position
- where: packages/ui/src/components/Along/runText.ts:49 (useRunText)
- scenario: A child updates a label's inline text-indent without changing its text or rerendering the host. The original text moves within the same item box, but the observer watches no attributes, so the visible copy stays at its old position until some other redraw.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text redraw observer misses style and class mutations
- confidence: sure

## Disabled Along tabs do not fade as they scroll off the run
- where: packages/ui/src/components/Along/runRow.module.css:16 (item)
- scenario: Scroll a disabled Along tab until only 10% of it remains on the run. Tabs.module.css sets opacity to 0.5 with the more specific .tab[data-disabled] selector. The shared fade loses to that selector, so the tab stays half opaque as it leaves.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Tabs/Tabs.module.css
- size: line
- cause: disabled opacity overrides the scroll fade instead of composing with it
- confidence: sure

## Changing an ancestor's direction can leave an Along row laid out backward
- where: packages/ui/src/components/Along/useRowRun.ts:10 (useInlineDirection)
- scenario: Change a language wrapper from dir=ltr to dir=rtl around an Along control whose subtree is memoized. The browser updates computed direction immediately, but the hook only reads it on its own commits. Item order and slider direction retain the old direction until the control rerenders.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed direction is sampled only on component commits
- confidence: sure

## Replacing a Bar's root can disable wheel scrolling
- where: packages/ui/src/components/Along/useRunScroll.ts:118 (useRunScroll)
- scenario: A curved Bar stays overflowing while its root element changes from div to footer. The root ref object and active flag stay the same, so the wheel listener remains on the removed div and the footer never receives the row's wheel handler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wheel listener lifecycle tracks the ref object rather than the element
- confidence: sure

## Event claim timers survive unmounting the log
- where: packages/ui/src/components/Along/lab/useEventLog.ts:82 (useEventLog)
- scenario: A control claims a logged event and the view unmounts in the same dispatch. Listener cleanup leaves the queued claim callback holding the native event and hook state setter. The callback still attempts to update the unmounted log.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scheduled claim callbacks are not canceled in cleanup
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
<!-- done: 20 findings, files read: 16 -->
