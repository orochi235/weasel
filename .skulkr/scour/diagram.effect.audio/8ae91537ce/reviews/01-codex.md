# diagram.effect.audio — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of live audio transport, graph planning and patching, preview state, and the React adapters.

## Reset leaves the previous audio preview on screen

`packages/diagram/src/effect/audio/liveRunner.ts:153` replaces the graph and its taps but only updates the published run if synchronization changes the error map. For a healthy graph with waveform or spectrum previews, Reset can consequently leave the previous samples on screen while the replacement graph is stopped. The React adapter only draws while playing, so this stale display lasts until playback resumes. Publish an errors-only run on Reset.

## An overtaken Play can still report an unlock failure

`packages/diagram/src/effect/audio/liveRunner.ts:122` checks the transport token only after the unlock promise resolves. If Pause, Reset, or a later Play overtakes an unlock that rejects, the superseded Play still rejects and the UI can announce a failure for an action that no longer applies. Check the token on the rejection path as well and report the failure only for the current Play request.
