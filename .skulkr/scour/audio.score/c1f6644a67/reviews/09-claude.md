# audio_3 findings

## createScore accepts bar options a note cannot play, then throws from the scheduler on every step forever
- where: packages/audio/src/score.ts:56 (createScore)
- scenario: `createScore(engine, { mood, tonic: NaN })` (or `gain: NaN`/negative, e.g. from an unset slider, or an unknown `bus`) returns normally. `eventsOf` writes `pitch: { midi: NaN }` / `gain: NaN`; the pattern player's `playStep` calls `engine.playNote` per event, `toFrequency` (pitch.ts:28) or the gain check throws, and `fire` rethrows the first failure out of the scheduler's timer callback on every step for as long as the score runs, with no sound. The package's convention (synthStarters' "throws ... at the call rather than when it comes due", `checkScoreMood` in `setMood`) is to refuse at the call; `createScore` should check `tonic`, `gain` (and `bus`, `seed`) up front.
- evidence: read (score.ts, scoreBar.ts `note`, patternPlayer.ts `playStep`/`fire`, pitch.ts `toFrequency`)
- severity: medium
- fix: packages/audio/src/score.ts, packages/audio/src/scoreBar.ts
- size: function
- cause: bar options never validated at the call
- confidence: sure

## A score holds the caller's mood object by reference, so a later in-place edit skips `checkScoreMood` and rewrites reported state
- where: packages/audio/src/score.ts:105 (createScore `setMood`), score.ts:57 (`target = initial`), score.ts:65 (`stateAt` `mood: target`)
- scenario: a consumer keeps one mood object and edits it (`m.urgency = slider.value; score.setMood(m)`). (1) `ScoreState.mood` of every bar already reported is that same object, so `state().mood`/an `onBar` log now shows the new mood beside the old `cue` and `params`, contradicting "the mood it was given ... and the parameters the bar was written from". (2) If an edit makes an axis NaN after `setMood` returned (or without calling `setMood` at all), the next bar's `stateAt` throws a RangeError inside `beforeStep`: `current` and `reported` are not updated, the previous bar's events and tempo replay indefinitely, `onBar` never fires again, and the RangeError is rethrown from the scheduler every step instead of at `setMood`. Copying the mood (`{ ...mood }`) in `setMood` and at creation fixes both.
- evidence: read
- severity: low
- size: line
- cause: mood stored by reference, not copied
- confidence: sure

## A mood missing an axis passes `checkScoreMood` and crashes `readScoreCue` with a TypeError
- where: packages/audio/src/scoreMood.ts:58 (checkScoreMood), scoreMood.ts:83 (readScoreCue)
- scenario: a mood read from JSON or built in JS without one axis, e.g. `{ valence: 0.5, tension: 0.2 }`. `Number.isNaN(undefined)` is false, so the check passes; `clamp(undefined, 0, 1)` is NaN, every distance is NaN, `raw.indexOf(Math.max(...raw))` is -1, and `SCORE_CUES[-1].name` throws `TypeError: Cannot read properties of undefined`. `resolveScoreMood` silently returns NaN `register`/`tempo`. The documented contract is a `RangeError` for a non-number axis; the check should test `typeof … !== 'number' || Number.isNaN(…)`.
- evidence: read
- severity: low
- size: line
- cause: NaN check does not cover a missing/non-number axis
- confidence: sure

## Brown noise is flat below about 150 Hz, not "down to a few Hz", and its color changes with the sample rate
- where: packages/audio/src/synthVoice.ts:43 (noiseSamples, brown branch)
- scenario: `y = (y + 0.02 * white()) / 1.02` is a one-pole lowpass with pole 1/1.02 ≈ 0.9804, time constant ≈ 51 samples, so its corner is fs/(2π·51) ≈ 150 Hz at 48 kHz (≈ 138 Hz at 44.1 kHz). Below that the "brown" noise is white, so a `playNoise({ noise: 'brown' })` rumble has none of the -6 dB/octave low end the comment promises, and two contexts at different rates get audibly different colors. A pole derived from the sample rate for a few-Hz corner (e.g. `1 - 2π·5/fs`) would match the comment.
- evidence: read (computed the corner from the coefficient)
- severity: low
- size: line
- cause: leak coefficient fixed per sample, not per second
- confidence: sure

## Files read
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 4 findings, files read: 9 -->
