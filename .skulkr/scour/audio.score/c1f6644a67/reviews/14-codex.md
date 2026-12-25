## Editing a reported mood rewrites the live score target
- where: packages/audio/src/score.ts:69 (createScore)
- scenario: An onBar consumer saves the reported mood and edits its urgency to preview another setting. The edit changes score.mood() and reaches the next bar without setMood, while the reported bar still has its original cue and tempo.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reported state aliases the live target
- confidence: sure

## Editing a reported bar can suppress future bar updates
- where: packages/audio/src/score.ts:118 (createScore)
- scenario: A consumer adjusts the bar number on a state() result for one-based display before the next bar. The next bar matches the edited current.bar, so beforeStep skips rewriting its events and reports the previous bar's parameters and cue age.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: public state aliases internal scheduling state
- confidence: sure

## High tension requests a fifth layer the score never plays
- where: packages/audio/src/scoreMood.ts:141 (resolveScoreMood)
- scenario: A pulsed mood with tension 1 reports a five-layer maximum. Once the build reaches its fifth layer, scoreBar emits exactly the same four layer types as before.
- evidence: read
- severity: low
- fix: packages/audio/src/scoreBar.ts
- size: line
- cause: layer range exceeds implemented layers
- confidence: sure

## A failed bulk load retains buffers whose handles the caller never receives
- where: packages/audio/src/soundCache.ts:77 (loadAll)
- scenario: A level preloads a batch with a missing effect and several valid, level-specific sound URLs. The batch rejects, but successful siblings remain cached, including siblings that finish after rejection. The caller discards the failed level and has no handles to free its buffers. Repeated failed imports with different valid URLs accumulate buffers until the whole cache is cleared.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: concurrent cache writes outlive a failed aggregate
- confidence: sure

## Stopped streams remain reachable through retained media elements
- where: packages/audio/src/streamStarter.ts:127 (restream)
- scenario: A page keeps its video element mounted after stopping its stream or disposing the engine. While the element and shared audio context remain live, the streaming WeakMap still holds the ended VoiceHandle, which closes over its voice and engine operations. Later streams on other elements leave that entry intact.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stream ownership registered without teardown cleanup
- confidence: sure

## A previously streamed element cannot move to a fresh audio context
- where: packages/audio/src/streamStarter.ts:94 (createStreamStarters)
- scenario: A page streams its persistent video element, disposes the engine, then creates a new engine with its own context and streams the same element. The new context's map misses and createMediaElementSource rejects because the element has already been associated with a source node, even though the old voice stopped.
- evidence: read
- severity: medium
- fix: packages/audio/src/types.ts, packages/audio/src/createAudioEngine.ts
- size: design
- cause: context-scoped lookup for an element-lifetime association
- confidence: sure

## Reusing a note options object can make an already booked glide throw
- where: packages/audio/src/synthStarters.ts:118 (createSynthStarters)
- scenario: A sequencer books a future note with a glide, then reuses its typed NoteOptions object for the next note by deleting the optional glide. The first note retains its resolved glide target, but at start noteOscillators reads ms from the now-absent glide and throws. Its booked settings should survive the later edit.
- evidence: read
- severity: medium
- fix: packages/audio/src/synthVoice.ts
- size: function
- cause: starter mixes resolved settings with live caller options
- confidence: sure

## Editing a returned pluck envelope affects independent score bars
- where: packages/audio/src/scoreBar.ts:94 (scoreBar)
- scenario: A consumer takes a generated plucked bar and increases an event's envelope release for its arrangement. The event exposes the module-level PLUCK object, so later scoreBar calls with the original arguments, including calls from another score, inherit the edit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: mutable preset escapes in generated events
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

<!-- done: 8 findings, files read: 9 -->
