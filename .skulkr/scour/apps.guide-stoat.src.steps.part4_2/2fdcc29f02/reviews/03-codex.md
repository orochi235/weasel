## Live canvas input can change the document during replay

- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)
- scenario: Record a drag with a pause before it starts, then press Replay and delete the box during that pause. The real Delete reaches the canvas dispatcher, so the recorded drag can miss its target. Replay should run against the restored baseline and the tape's input until it ends or is stopped.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/recording.ts
- size: design
- cause: playback guards the history panel while leaving live dispatcher input enabled
- confidence: sure

## Recording a label edit drops the edited text

- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:33 (FEATURES)
- scenario: Start recording, double-click an existing box label, type a new name, click the canvas to commit it, and stop. Replaying restores the old label and can reopen its editor, but the tape contains none of the typing that supplied the new name. The replay demo should either capture and replay these edits or keep text editing outside the recordable surface.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/recording.ts
- size: design
- cause: the mounted text editor consumes DOM input outside the gesture recording
- confidence: sure

## Replay loses native paste and drop edits

- where: apps/guide-stoat/src/steps/50-replay/recording.ts:35 (createRecorder)
- scenario: With an image on the clipboard, start recording and paste it onto the canvas. The draw preset ingests the image from the native paste event. The tape can keep Cmd/Ctrl+V's key events, but it keeps neither the paste event nor its payload, and replaying synthetic key events creates no paste event. The image disappears when the baseline is restored and never returns.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx, apps/guide-stoat/src/steps/50-replay/baseline.ts
- size: design
- cause: ingestion accepts events and payloads outside the recording format
- confidence: sure

## Transform Again replays with the most recent transform instead of the recorded starting transform

- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:32 (baselineOf)
- scenario: Select a box, nudge it right, record Cmd/Ctrl+D, and stop. Nudge the box up before pressing Replay. The baseline restores the pose and history from before the recording, but Transform Again reads the scene's current last transform from a WeakMap and repeats the upward nudge. It should repeat the rightward nudge present when recording began.
- evidence: read
- severity: medium
- size: design
- cause: scene snapshot excludes transform repeat memory
- confidence: sure

## Center snapping treats the middle of a multi-selection as a box center

- where: apps/guide-stoat/src/steps/48-feature/centers.ts:18 (BOX_CENTERS.collect)
- scenario: Select Start and Done together and drag their selection bounds near Work. The move supplies the union's box.center probe, so the whole selection can snap to Work with neither dragged box centered there. This source promises to align the center of the dragged box, so the union probe should not qualify as a single box.
- evidence: read
- severity: low
- size: function
- cause: the box probe role describes geometry rather than the dragged node kind or count
- confidence: sure

## Frame-per-event replay turns separate clicks into a double-click

- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:85 (ReplayApp)
- scenario: Record two clicks at the same point on a label with one second between them. The original clicks do not open its editor. With A frame per event on, replay emits the two press/release pairs within a few frames, so the recognizer sees a double-click and opens the editor. Playback pacing should preserve the timing used to classify the gesture.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/baseline.ts, packages/replay/src/replay.ts
- size: design
- cause: replay uses fresh DOM event timestamps after discarding the recorded intervals
- confidence: sure

## Files read

apps/guide-stoat/src/steps/45-3d/roomScene.ts
apps/guide-stoat/src/steps/48-feature/Feature.css
apps/guide-stoat/src/steps/48-feature/Feature.tsx
apps/guide-stoat/src/steps/48-feature/authoring.ts
apps/guide-stoat/src/steps/48-feature/centers.ts
apps/guide-stoat/src/steps/48-feature/document.ts
apps/guide-stoat/src/steps/48-feature/runtime.ts
apps/guide-stoat/src/steps/49-registry/Registry.css
apps/guide-stoat/src/steps/49-registry/Registry.tsx
apps/guide-stoat/src/steps/49-registry/RegistryPanel.tsx
apps/guide-stoat/src/steps/49-registry/lock.ts
apps/guide-stoat/src/steps/49-registry/reflect.ts
apps/guide-stoat/src/steps/50-replay/Replay.css
apps/guide-stoat/src/steps/50-replay/Replay.tsx
apps/guide-stoat/src/steps/50-replay/baseline.ts
apps/guide-stoat/src/steps/50-replay/recording.ts
apps/guide-stoat/src/steps/51-viewer/Viewer.css
apps/guide-stoat/src/steps/51-viewer/Viewer.tsx
apps/guide-stoat/src/steps/51-viewer/document.ts
apps/guide-stoat/src/steps/index.ts

<!-- done: 6 findings, files read: 20 -->
