## Runner seeks wait for evaluation before moving the attached clock
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:53 (bridgeClock)
- scenario: While playing on a seekable clock, call runner.seek(5) with an asynchronous evaluator already in flight. The runner updates its internal time without notifying subscribers, so the clock continues from its old position. Its next frame can overwrite the requested time before the queued evaluation starts. The seek should move the clock when requested.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: seek intent inferred from run publication
- confidence: sure

## Reset can start a new run on a clock with a nonzero opening position
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:43 (bridgeClock)
- scenario: Reset a runner attached to a nonseekable clock configured to open at a nonzero elapsed time. The runner clears its run, then the bridge resets the clock and sees that the clock did not land at zero. It calls runner.seek at the opening time, which queues an evaluation and fills the run again while paused. Reset should leave the run cleared while synchronizing time to the clock's opening position.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/runner/runner.ts
- size: design
- cause: reset synchronization uses evaluating seek
- confidence: likely

## Turning a banded symbol can put a cut label across an inlet wire
- where: packages/diagram/src/effect/symbolFlow.ts:63 (flowing)
- scenario: Draw a downward bar with one signal inlet and six bands. Its 180 px row height puts the nearest cuts 15 px on either side of the centered inlet. A cut such as 0.125 clears the row's 17 px label-height test and stays centered. After transposition the label remains horizontal, so any measured width over 30 px crosses the vertical signal wire. Clearance should use the label's horizontal extent when the symbol flows down.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/symbolParts.ts, packages/diagram/src/effect/symbols.ts, packages/diagram/src/effect/glyphs.ts
- size: function
- cause: row clearance uses label height before transposing unrotated text
- confidence: sure

## Reset can resume playback on a nonseekable clock
- where: packages/diagram/src/effect/runner/useEffectRunner.ts:42 (bridgeClock)
- scenario: With a nonseekable clock configured with opening rate 1, let playback move away from zero and call runner.reset(). clock.reset() synchronously restores rate 1 and notifies follow, which sets runner.playing back to true. The outer pause check then reads the changed runner state and leaves the clock running. The runner's reset should keep both paused.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: synchronous clock feedback replaces the requested play state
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
