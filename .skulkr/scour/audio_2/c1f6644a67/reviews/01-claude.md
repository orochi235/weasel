## A scheduler whose pass interval is not shorter than its lookahead is accepted, and then reaches every booked event late
- where: packages/audio/src/scheduler.ts:63 (checkSchedulerTiming)
- scenario: `createAudioEngine({ lookahead: 20, tickInterval: 50 })`, or `lookahead: 0` with any interval. Both pass `checkSchedulerTiming` (lookahead only has to be ≥ 0, interval only in (0, 2^31−1]). An event booked past the lookahead is fired by the first pass whose `now + lookahead` reaches it. With passes `interval` apart, that pass can come up to `interval − lookahead` ms after the event's time, so ordinary playback sounds late, jittering by up to that much, and `onLate` fires on a steady stream of events. A pattern player at 120 bpm with 16th-note steps (125 ms) and lookahead 0 drifts audibly. The options should be refused, or the interval clamped below the lookahead, since the scheduler cannot do its job with them.
- evidence: read
- severity: medium
- fix: packages/audio/src/scheduler.ts
- size: line
- cause: lookahead and interval validated separately, never against each other
- confidence: likely

## `patternVoicePeaks` takes any `lookahead`, and a NaN or negative one silently miscounts the peaks
- where: packages/audio/src/patternLoad.ts:44 (patternVoicePeaks)
- scenario: `patternVoicePeaks(events, { tempo: 120, lookahead: NaN })` (for example, an engine option read from a config that failed to parse) makes every span's `from` NaN. The edge sort's comparator then returns NaN, the sort order is undefined, and the reported peak is arbitrary instead of a throw. A negative lookahead shortens every span, so the peak comes out too low. Every other timing option here is checked (`checkTempo`, `checkSteps`, the `hitMs` result), and the engine refuses the same value through `checkSchedulerTiming`. This one should go through `checkSpan('lookahead', …)` too.
- evidence: read
- severity: low
- fix: packages/audio/src/patternLoad.ts
- size: line
- cause: unvalidated option
- confidence: sure

## A resume watch created on an already-closed context arms gesture listeners that nothing disarms until dispose
- where: packages/audio/src/resumeWatch.ts:39 (createResumeWatch)
- scenario: An engine built on a context that is already `closed` (one the app closed earlier and handed in again) runs `if (ctx.state !== 'running') arm()`. That adds five window listeners, and every pointer, touch, click and keydown then calls `unlock()`, which rejects and is swallowed. No `statechange` ever fires for a context that is already closed, so the branch that disarms on `closed` never runs. The listeners stay until `dispose()`. The construction-time check should leave a closed context unarmed, as `onStateChange` does.
- evidence: read
- severity: low
- fix: packages/audio/src/resumeWatch.ts
- size: line
- cause: initial arm ignores the closed state
- confidence: sure

## Files read
packages/audio/src/insertRoute.ts
packages/audio/src/insertSlot.ts
packages/audio/src/inserts.ts
packages/audio/src/lerp.ts
packages/audio/src/liveVoice.ts
packages/audio/src/oscillator.ts
packages/audio/src/param.ts
packages/audio/src/patchCheck.ts
packages/audio/src/patternLoad.ts
packages/audio/src/patternPlayer.ts
packages/audio/src/pbt.fixture.ts
packages/audio/src/periodicWave.ts
packages/audio/src/pitch.ts
packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts

<!-- done: 3 findings, files read: 15 -->
