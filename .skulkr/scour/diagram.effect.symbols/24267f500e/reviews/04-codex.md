## Runner seeks publish a result for the requested time before the attached clock can clamp it
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)
- scenario: With a paused one-second clock, call runner.seek(2). The evaluator runs at 2 seconds and publishes that run while the clock is still at its old time. Only the publication notifies the bridge, which then clamps the clock to 1 second and schedules another evaluation. A runner seek should evaluate the clock's accepted time and work even if evaluation at the requested time would hang.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: clock synchronization driven by run publication
- confidence: sure

## Reset can restart playback on a non-seekable clock
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)
- scenario: Attach a non-seekable clock declared with opening rate 1, let it advance, and call runner.reset(). The bridge pauses the clock and then calls clock.reset(), which restores rate 1 and synchronously notifies follow(). The runner resumes inside that notification, so the subsequent pause check sees it playing and leaves both playing. Reset should leave the runner paused at the clock's start.
- evidence: read
- severity: medium
- size: function
- cause: clock reset notification overwrites runner play state
- confidence: sure

## Downward bars can draw the stage title over the cut value
- where: packages/diagram/src/effect/symbols.ts:40 (bar)
- scenario: Draw a two-band bar for a stage titled Threshold with one control input, direction down and controlSide right. The only cut label is centered 10 px above the bar's top edge, and the title occupies the same horizontal midpoint with its bottom 4 px above the edge. Ordinary text overlaps.
- evidence: read
- severity: low
- size: function
- cause: turned title and cut labels share the same edge
- confidence: sure

## Cut labels can still overlap an inlet after being moved
- where: packages/diagram/src/effect/symbolParts.ts:138 (cutLabels)
- scenario: Draw a two-band 72 px bar with three signal inlets plus a separate steering input. The signal inlets are at 18, 36 and 54 px and the cut is at 36 px. The centered label hits the middle inlet and the upper placement hits the first, so the code chooses the lower placement, whose box spans 38–55 px and crosses the third inlet's wire.
- evidence: read
- severity: low
- size: function
- cause: unchecked final label placement
- confidence: sure

## Files read

packages/diagram/src/effect/runner/types.ts
packages/diagram/src/effect/runner/useEffectRunner.ts
packages/diagram/src/effect/skipFixture.ts
packages/diagram/src/effect/stageTypes.ts
packages/diagram/src/effect/symbolFlow.ts
packages/diagram/src/effect/symbolParts.ts
packages/diagram/src/effect/symbols.ts
packages/diagram/src/effect/types.ts

<!-- done: 4 findings, files read: 8 -->
