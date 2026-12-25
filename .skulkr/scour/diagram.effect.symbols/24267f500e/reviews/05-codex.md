## Seeking the runner while paused leaves the attached clock at its old time until evaluation finishes
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)
- scenario: Pause a seekable host clock at one second and call runner.seek(2) with an async evaluator. The runner changes its time immediately without emitting to subscribers. The bridge only moves the clock when a run publishes or another notifying operation occurs, so a slow evaluator leaves the host clock and other consumers at one second while the runner evaluates two seconds.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: function
- cause: runner seeks do not notify the clock bridge when time changes
- confidence: sure

## Reset can restart playback on a non-seekable clock
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)
- scenario: Attach createClock({ seekable: false, rate: 1 }), let it advance, and call runner.reset(). The bridge first pauses the clock, then clock.reset() restores its opening rate of 1 and synchronously notifies follow(), which calls runner.play(). The outer pause check then sees the runner playing and leaves both playing. Reset should leave the runner and clock paused.
- evidence: read
- severity: medium
- size: function
- cause: clock reset notifications are fed back during a runner reset
- confidence: sure

## A diamond can put a signal inlet and a control inlet at the same point
- where: packages/diagram/src/effect/symbolParts.ts:95 (diamond)
- scenario: Draw a decision with two image inlets and three control inlets arriving from below. The lower signal anchor is (0, 2/3), and the first control anchor is (1/8, 5/8). Relative to the center they give proportional rays, so port resolution puts both on the same lower-left outline point. Their wire endpoints and connection targets should be distinct.
- evidence: read
- severity: medium
- size: function
- cause: signal and control placements share the same projected diamond edge
- confidence: sure

## Turned band symbols can draw adjacent cut labels on top of each other
- where: packages/diagram/src/effect/symbolParts.ts:132 (cutLabels)
- scenario: Draw a three-band bar or crossover down a column with frequency cuts displayed as 10000.25 and 12000.25. After transposition, the horizontal text labels share a baseline and their centers are only 30 px apart for the bar or 28 px for the crossover. The labels are wider than that spacing and overlap. The column should leave room for the horizontal labels.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolFlow.ts, packages/diagram/src/effect/symbols.ts, packages/diagram/src/effect/glyphs.ts
- size: function
- cause: band spacing accounts for row label height before transposition and ignores column label width
- confidence: sure

## Abandoning a step on a pipeline change leaves its evaluator's abort signal live
- where: packages/diagram/src/effect/runner/types.ts:19 (EffectEvalContext.signal)
- scenario: Start a step whose evaluator is awaiting abortable image work, then replace the pipeline through the hook. setPipeline drops the old pass, but its evaluator received the runner-wide signal. That signal survives the change, and stepRun waits for the obsolete evaluator before it can retry on the replacement pipeline. An evaluator relying on the documented abandonment signal cannot cancel the obsolete work.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts, packages/diagram/src/effect/runner/pass.ts
- size: design
- cause: evaluator cancellation follows the runner rather than the pass lifetime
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

<!-- done: 5 findings, files read: 8 -->
