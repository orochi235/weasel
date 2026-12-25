## Editing a reported score mood bypasses validation and can prevent restart
- where: packages/audio/src/score.ts:118 (createScore)
- scenario: Read state().mood in a settings panel and set its tension from an empty numeric input's valueAsNumber. The public mutable object is the live target, so this bypasses setMood and the next start throws. Editing it to a valid value also rewrites the mood in previously reported state without updating that state's parameters. The onBar callback exposes the same object.
- evidence: read
- severity: medium
- fix: packages/audio/src/score.ts
- size: function
- cause: shared mutable score state
- confidence: sure

## Editing an entry in the exported cue catalog changes engine-wide cue recognition
- where: packages/audio/src/scoreMood.ts:24 (SCORE_CUES)
- scenario: A cue editor takes SCORE_CUES[0] as its initial form model and sets its mood to the user's custom mood. The assignment typechecks, and subsequent readScoreCue calls in every score now compare against the edited mood instead of the documented built-in cue.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreMood.ts
- size: design
- cause: mutable public reference to built-in cue definitions
- confidence: sure

## Editing one returned pluck envelope changes all future score bars
- where: packages/audio/src/scoreBar.ts:94 (scoreBar)
- scenario: A caller takes the returned events for the investigation cue and shortens the first event's envelope.release before handing the events to a player. The edit also affects its sibling events and subsequent scoreBar calls in unrelated scores because the events expose the module's shared PLUCK object. The same scoreBar arguments can consequently return different envelope settings.
- evidence: read
- severity: medium
- fix: packages/audio/src/scoreBar.ts
- size: function
- cause: mutable envelope shared across results and calls
- confidence: sure

## The score reports a fifth layer that the bar writer cannot add
- where: packages/audio/src/scoreMood.ts:141 (resolveScoreMood)
- scenario: A pulsed mood with tension 0.9 resolves to five layers. At cue bar 8 the documented layer buildup reaches five, but the writer emits the same four layers as at cue bar 6 for the same chord. ScoreState.params advertises five as the maximum even though no fifth layer exists.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreMood.ts
- size: line
- cause: layer limit exceeds implemented layers
- confidence: sure

## Finished streams keep the last voice and its engine reachable through the media element
- where: packages/audio/src/streamStarter.ts:127 (restream)
- scenario: An app supplies a long-lived video element and its own shared AudioContext. It streams the video through an engine, stops playback and disposes that engine while retaining the video and context. The context's streaming map still holds the last voice handle under the video key, retaining the voice operations and their engine state until the element is streamed again or collected.
- evidence: read
- severity: medium
- fix: packages/audio/src/streamStarter.ts
- size: function
- cause: stream ownership is assigned at start and never cleared
- confidence: sure

## A queued ended event from the previous playback can stop a replacement stream
- where: packages/audio/src/streamStarter.ts:55 (mediaSource)
- scenario: A video reaches its end and queues an ended event. Before delivery the app restreams the same video from offset zero. Its new stream installs the same unconditional finish listener for ended, so delivery of the queued event pauses and tears down the replacement even though the element is playing again.
- evidence: read
- severity: medium
- fix: packages/audio/src/streamStarter.ts
- size: function
- cause: ended listener does not check current playback state
- confidence: likely

## Editing a queued synth note can invalidate its already-resolved pitch glide
- where: packages/audio/src/synthStarters.ts:78 (noteOscillators)
- scenario: Schedule a future note from a mutable NoteOptions object with a glide, then delete its optional glide field to reuse that object for a second note. The first starter still has a resolved glide target, but reads note.glide.ms when it starts. It throws instead of playing the glide accepted at booking.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthStarters.ts
- size: function
- cause: deferred starter mixes a validated snapshot with live options
- confidence: sure

## An edited noise patch can reach the starter with shaping it never validated
- where: packages/audio/src/synthStarters.ts:134 (createSynthStarters)
- scenario: Schedule a future noise hit using a reusable NoiseOptions object with a low-pass filter, then change the filter frequency and envelope for the next hit. The first hit reads the later settings at startup. Its original values were checked at booking, but its graph uses the mutable object at playback.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthStarters.ts
- size: function
- cause: deferred noise starter retains mutable options after validation
- confidence: sure

## Worker timers add worker startup and dispatch latency to the requested delay
- where: packages/audio/src/tickTimer.ts:18 (WORKER_SOURCE)
- scenario: Immediately book a short timer on a fresh timer instance while its worker is still starting. The worker waits the full delay after it eventually receives the message, even if the requested deadline has passed. The fallback instead subtracts the time already elapsed since booking. The timer can add a full scheduling interval to an already late wakeup.
- evidence: read
- severity: low
- fix: packages/audio/src/tickTimer.ts
- size: function
- cause: worker receives a relative delay with no booking timestamp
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

<!-- done: 9 findings, files read: 9 -->
