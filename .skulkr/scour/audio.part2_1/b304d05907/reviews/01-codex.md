## Restarting a score replaces its reported state before any bar is booked
- where: packages/audio/src/score.ts:161 (createScore)
- scenario: Play through bar 1, stop, change the mood, and start a minute in the future. Immediately calling state() describes a new bar 0 and mood while the last booked bar is still bar 1. The public contract says state() returns the bar most recently booked.
- evidence: read
- severity: low
- fix:
- size: function
- cause: start overwrites the published state with the pending run's initial state
- confidence: sure

## A queued flush from before stop fires immediately after restart
- where: packages/audio/src/scheduler.ts:187 (createScheduler)
- scenario: With the scheduler running, book a callback for now, then call stop() and start() in the same task. The old microtask still sees running true and fires the surviving callback at the end of the task. The restarted scheduler was supposed to wait until the first interval unless started with promptly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pass timers are generation-checked and queued flushes survive across runs
- confidence: sure

## A fetch restarted from the cache's abort handler joins the canceled request
- where: packages/audio/src/soundCache.ts:118 (clear)
- scenario: A custom fetch wrapper uses the supplied abort signal to restart loading a still-needed sound through cache.load(url) when the cache is cleared. Abort dispatch is synchronous, and the old in-flight map is still populated during dispatch. The retry receives the old task and rejects as cleared instead of fetching for the new cache generation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort listeners run before the cleared cache state is published
- confidence: sure

## Replacing and immediately playing an element's source keeps the old stream voice
- where: packages/audio/src/streamStarter.ts:40 (mediaSource)
- scenario: Stream a caller-owned element, then assign a different URL to its src and immediately call play() on the element. The reset queues emptied, but play() can set paused to false before the event is delivered. The handler ignores the reset, leaving the old voice and its bus slot attached and routing the replacement URL through it. Resetting the element is supposed to end that voice.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: emptied checks current paused state instead of whether the active stream's resource was reset
- confidence: sure

## Stopping a stream from the element's playing event reports a drop
- where: packages/audio/src/streamStarter.ts:93 (mediaSource)
- scenario: Stream a caller-owned element and stop the voice in an element playing listener, for example when a preview was canceled while buffering. The browser dispatches playing before resolving the play promise. Teardown reads began as false and reports onDrop('stopped'), although the element reached playback and should report onDone.
- evidence: read
- severity: low
- fix:
- size: function
- cause: playback start is recorded only by the later promise continuation
- confidence: sure

## A mood set after an unbooked bar line can change that bar
- where: packages/audio/src/score.ts:139 (createScore)
- scenario: With a 60 BPM score, stall across the 4000 ms line before the scheduler has booked bar 1. Call setMood at 4050 ms before the delayed pass runs. The pattern still books the 4000 ms step because it is less than one step late, and the score reads the newly set mood for it. setMood promises to take effect on an unbooked bar whose line is still ahead, so this change should begin at bar 2.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: later bars read the latest target without checking when it was set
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

<!-- done: 6 findings, files read: 11 -->
