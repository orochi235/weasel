## Disabling seeking mid-drag drops the terminal seek notification
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:49 (useSpanSeek)
- scenario: A parent records held=true on press, then removes onSeek while switching the strip to read-only without unmounting it. The effect cancels the session after useLatest has stored undefined, so the cancellation never sends held=false and the parent's scrub state stays held.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cancellation uses the removed callback
- confidence: sure

## Arrow keys emit a release while the pointer still owns the seek
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:37 (useSpanSeek)
- scenario: Focus the slider, hold a pointer down and press Right or End. The key sends held=false although the pointer session remains active, and the next move sends held=true again. A consumer using held to pause playback resumes it during the same drag.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: keyboard seeks ignore the active pointer session
- confidence: sure

## A reused span object lets the first label overflow into its next occurrence
- where: packages/ui/src/components/SpanStrip/spanLayout.ts:88 (placeSpans)
- scenario: Pass [entry, entry] for a repeated step with a long label and short duration. The two placements have distinct times, but the second is excluded from the first placement's open test by object identity. The first label receives overflow-visible treatment where it should be clipped at the second occurrence.
- evidence: read
- severity: low
- fix:
- size: line
- cause: object identity used for placement identity
- confidence: sure

## Ruler tick iteration can stop advancing and hang rendering
- where: packages/ui/src/components/SpanStrip/SpanStrips.tsx:50 (rulerTicks)
- scenario: Call rulerTicks for a 0.001 ms window starting at 1.75e12 ms, with width 1024 and steps [0.0001]. The first index is 17500000000000000, and adding one leaves it unchanged. The first tick stays inside the window and repeats until the tab exhausts memory.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unbounded increment of an unsafe integer index
- confidence: sure

## A zero tooltip disappears from a stat label
- where: packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)
- scenario: Give a stat label "remaining" and tip={0} from a numeric result. Zero is a valid ReactNode, but the truthiness test removes the focusable tooltip trigger and its content.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on ReactNode
- confidence: sure

## Pointer seeking and the playhead use different horizontal ranges
- where: packages/ui/src/components/SpanStrip/useSpanSeek.ts:44 (useSpanSeek)
- scenario: In a 100 px wide strip with the built-in 1 px borders, a press at the left edge of the visible track seeks 1% into the window. The playhead's containing block starts inside the border, so that position should seek to the window start. The same offset prevents seeking to the window end at the last edge of the track.
- evidence: read
- severity: low
- fix:
- size: line
- cause: border-box input mapped to an inner-box playhead
- confidence: sure

## A fractional window exposes a collapsed accessibility range
- where: packages/ui/src/components/SpanStrip/SpanStrip.tsx:44 (SpanStrip)
- scenario: Set window to { from: 0, to: 0.4 } and at to 0.2 for a sub-millisecond profiling strip. The playhead is halfway and the slider accepts different values, but aria-valuemin, aria-valuemax and aria-valuenow all report zero.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rounding ARIA range and value to whole milliseconds
- confidence: sure

## A palette nested in a ring lead displaces the ring's arrow targets
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)
- scenario: Put a small SwatchGrid in a ring group's lead and add several swatches to the group itself. The descendant query includes the lead's buttons before the group's own, but the keyboard handler's indices still start at the group's first option. Navigation from the ring can focus the wrong swatch, including one in the lead.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchButton.tsx
- size: function
- cause: unscoped descendant query for indexed swatches
- confidence: sure

## A lead that grows on its own leaves the rings at their old spacing
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:60 (useSwatchMetrics)
- scenario: A lead loads an image or expands through its own local state while the palette props stay the same. Its height can change without a SwatchRings commit. Ring placement keeps the old lead thickness and the enlarged lead can cover a neighboring row.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ring thickness measured only on parent commits
- confidence: sure

## Moving from a swatch onto its ring's scroll band leaves a stale hover readout
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:148 (RingGroup)
- scenario: Hover an unfocused swatch on a scrollable ring, then move onto an exposed part of that ring's drag band. The band is still a hit target inside the same group, so its pointer-leave handler does not run. The caller keeps displaying the old color while the pointer is over no swatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clearing hover only on exit from the group
- confidence: sure

## Inner-ring swatches can lose their only route back to the preceding ring
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:209 (ringStep)
- scenario: Fit two rings with three columns and seven swatches. The last ring holds indices 3 through 6. From index 6, the i-minus-columns candidate is index 3 on the same ring, so it fails the adjacent-ring test. An arrow aimed at an outer-ring swatch cannot move there from this position even when that swatch is the only candidate in the arrow's direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fixed column offset on the overflow ring
- confidence: sure

## Keyboard focus on a switch can disappear in forced colors
- where: packages/ui/src/components/Switch/Switch.module.css:34 (.switch[data-focus-visible] .track)
- scenario: Tab to a switch in forced-colors mode with a theme whose focus-ring color matches the system Canvas color. The track opts out of forced color adjustment, so the outline stays transparent and the shadow keeps the theme color. On the Canvas background the focus state has no visible indicator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: forced-colors opt-out preserves a transparent outline and a theme-colored focus ring
- confidence: likely

## Files read

packages/ui/src/components/SpanStrip/SpanStrip.tsx
packages/ui/src/components/SpanStrip/SpanStrips.tsx
packages/ui/src/components/SpanStrip/index.ts
packages/ui/src/components/SpanStrip/spanLayout.ts
packages/ui/src/components/SpanStrip/useSpanSeek.ts
packages/ui/src/components/Spinner/Spinner.module.css
packages/ui/src/components/Spinner/Spinner.tsx
packages/ui/src/components/Spinner/index.ts
packages/ui/src/components/StatRow/StatRow.module.css
packages/ui/src/components/StatRow/StatRow.stories.tsx
packages/ui/src/components/StatRow/StatRow.tsx
packages/ui/src/components/StatRow/index.ts
packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/Switch/Switch.module.css
packages/ui/src/components/Switch/Switch.stories.tsx

<!-- done: 12 findings, files read: 21 -->
