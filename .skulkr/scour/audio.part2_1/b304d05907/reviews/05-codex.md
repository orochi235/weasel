## A future score start can use the superseded tempo to recover bar zero
- where: packages/audio/src/score.ts:171 (createScore.setMood)
- scenario: Start a dread score at a future time, then set urgency while the line is still ahead and before the first booking. Stall the main thread across that line until about 150 ms after it. The replacement mood is selected for bar zero, but the pattern player checks for missed steps before calling beforeStep and still has dread's 250 ms step. It books step zero late instead of skipping to urgency's next step at about 214 ms, and the recovered bar starts with the wrong events. The mood that governs bar zero should also govern the step grid used to recover it.
- evidence: read
- severity: medium
- fix: packages/audio/src/score.ts
- size: function
- cause: future bar-zero mood updated without its pending tempo
- confidence: sure

## A skipped first bar can lose the cue age of its replacement mood
- where: packages/audio/src/score.ts:141 (createScore beforeStep)
- scenario: Start at a future time with dread, then set { valence: 1, tension: 0.1, urgency: 0 } while that line is ahead and bar zero is still unbooked. Both moods run at 60 BPM, and the replacement reads as wonder. Stall across all of bar zero. Bar 1 reports cueBar 0 because current still represents dread, even though bar zero was assigned wonder and cueBar is meant to include skipped bars.
- evidence: read
- severity: medium
- fix: packages/audio/src/score.ts
- size: function
- cause: skipped bar-zero cue compared against the original start mood
- confidence: sure

## Stopping from a callback can lose a large due batch
- where: packages/audio/src/scheduler.ts:209 (createScheduler.stop)
- scenario: A consumer books a bulk event list with a few hundred thousand callbacks due in one window, with the first callback stopping the scheduler. Spreading the remaining batch into a single push exceeds the JavaScript engine's argument limit. The timer has already been disarmed and the unfired entries already spliced out, so a restart cannot fire them.
- evidence: read
- severity: low
- fix: packages/audio/src/scheduler.ts
- size: line
- cause: unbounded batch used as a function argument list
- confidence: sure

## A load started by an abort listener during clear still uses the old cache state
- where: packages/audio/src/soundCache.ts:114 (createSoundCache.clear)
- scenario: An injected fetch registers an abort listener that starts loading a fallback URL through the same cache. The listener runs synchronously during clear and receives the old already-aborted signal, so the fresh request rejects as cleared. A retry of the same URL instead joins the canceled request still in inflight. Clear should publish the empty cache and replacement controller before notifying abort listeners.
- evidence: read
- severity: low
- fix: packages/audio/src/soundCache.ts
- size: function
- cause: abort notification precedes cache reset
- confidence: sure

## A failed replacement stream can stop the earlier stream
- where: packages/audio/src/streamStarter.ts:181 (restream)
- scenario: Restream a caller-owned element that is already playing, in a browser where calling play again after pausing can be denied by autoplay policy. The new starter pauses and tears down the earlier voice before it calls play. If the new play rejects, the new voice reports failed and the earlier one is already gone. The documented handoff leaves the earlier stream playing when the replacement drops.
- evidence: read
- severity: medium
- fix: packages/audio/src/streamStarter.ts
- size: design
- cause: ownership transferred before playback succeeds
- confidence: likely

## Restarting a score reports a new bar before it has been booked
- where: packages/audio/src/score.ts:161 (createScore.start)
- scenario: Play through bar 2, stop, set a new mood, and schedule a restart ten seconds ahead. During the wait, state() reports the next run's bar zero and its new cue, despite no new booking or onBar notification. A display polling state() sees a different last-booked bar from one following onBar.
- evidence: read
- severity: low
- fix: packages/audio/src/score.ts
- size: function
- cause: pending run state replaces the last booked snapshot
- confidence: sure

## Replacing media while the first play is pending can stop the replacement
- where: packages/audio/src/streamStarter.ts:93 (mediaSource)
- scenario: Start streaming a caller-owned element whose initial play promise is pending while a slow file buffers. Replace its src and call play() again in the same task, the swap that onEmptied explicitly allows once the element is playing again. The reset aborts the original play promise. Its rejection handler unconditionally marks the voice failed and calls finish(), pausing the replacement even though its play was requested successfully.
- evidence: read
- severity: medium
- fix: packages/audio/src/streamStarter.ts
- size: function
- cause: initial play rejection ignores a subsequent playback attempt
- confidence: likely

## Long worker timers wait out time twice after an overdue wakeup
- where: packages/audio/src/tickTimer.ts:18 (WORKER_SOURCE)
- scenario: Book a worker timer for 30 days, a delay supported by createTickTimer's long-delay path. If the worker's first roughly 25-day timer task cannot run for several days and resumes after the deadline, it still arms the remaining roughly five days. The fallback's after implementation rechecks its deadline on a chunk boundary and runs an overdue callback without that added wait.
- evidence: read
- severity: low
- fix: packages/audio/src/tickTimer.ts
- size: function
- cause: remaining delay uses nominal chunk length instead of elapsed time
- confidence: sure

## Files read

packages/audio/src/resumeWatch.ts
packages/audio/src/scheduler.ts
packages/audio/src/score.ts
packages/audio/src/scoreBar.ts
packages/audio/src/scoreMood.ts
packages/audio/src/soundCache.ts
packages/audio/src/spatialize.ts
packages/audio/src/streamStarter.ts
packages/audio/src/synthStarters.ts
packages/audio/src/synthVoice.ts
packages/audio/src/tickTimer.ts

<!-- done: 8 findings, files read: 11 -->
