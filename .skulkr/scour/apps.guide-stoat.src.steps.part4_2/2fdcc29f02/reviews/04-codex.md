## Replay loses edits made in the label editor
- where: apps/guide-stoat/src/steps/50-replay/recording.ts:35 (createRecorder)
- scenario: Start recording, double-click Start's label, replace its text, commit, and stop. The diagram preset enables the text editor, whose draft and commit use DOM input in an overlay. The recorder captures canvas gestures and window key events, and replay dispatches synthetic events that cannot perform native text entry. Restoring the baseline therefore brings back the original text without reproducing the recorded edit.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: design
- cause: text editor input falls outside the recording format
- confidence: sure

## Replay starts with the current entered group instead of the recorded one
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:31 (baselineOf)
- scenario: Enter the opening Work and Done group before recording, record a click on Work, stop, and leave the group before replaying. Group entry lives in the canvas's entered-group scope and is absent from the baseline. The click is now resolved from outside the group and selects the group, whereas the recorded click selected Work.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: function
- cause: missing entered-group baseline
- confidence: sure

## The registry inspector omits root actions shadowed by canvas actions
- where: apps/guide-stoat/src/steps/49-registry/reflect.ts:54 (actionRow)
- scenario: Mount the exported RegistryApp under a WeaselProvider and register a root action with id `delete`, as the registry test registers its own root action. The draw preset already registers Delete in the canvas, so the canvas action remains the winner. Its row reports the canvas and any same-scope shadowed labels, but never reports the covered root registrant even though the inspector already reads both scopes.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/49-registry/reflect.ts
- size: function
- cause: shadow list drawn only from the winning scope
- confidence: sure

## Live canvas input can edit the document during playback
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:99 (ReplayApp)
- scenario: Replay a recording with two drags separated by a few seconds in realtime mode. Between the drags, press Mod+Z while the canvas owns the keys. The live canvas still routes undo, removing the first replayed move from the document and history, so the second drag runs against a different state and the replay can finish with a different document. The history panel is disabled during replay for this same kind of interference, but the canvas's live input remains enabled.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: design
- cause: no isolation from live input during playback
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

<!-- done: 4 findings, files read: 20 -->
