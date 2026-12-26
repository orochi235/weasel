## The Actions tab omits root registrations shadowed by the canvas
- where: apps/guide-stoat/src/steps/49-registry/reflect.ts:53 (actionRow)
- scenario: A caller mounts RegistryApp under a provider with a root registration whose id matches a canvas action such as undo. The Actions tab labels the live row as canvas but builds its list of covered registrations only from that canvas's local stack. The root registration remains hidden from the inspector even though it is covered and can become live when the canvas releases its registration.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scope-local shadow list used for a cross-scope lookup
- confidence: sure

## Replay uses the current entered group instead of the recorded one
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:32 (baselineOf)
- scenario: Group two boxes, double-click to enter the group, and record a drag on one child. Stop recording, leave the group, then replay. The baseline restores the group in the document but never re-enters it in the canvas. The select tool resolves the press as a hit on the group instead of the original hit on its child.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: design
- cause: baseline omits the canvas's entered-group state
- confidence: sure

## Live canvas edits can interleave with playback
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)
- scenario: Record a drag after a pause, then start realtime replay. During the pause, click the canvas and delete the box the recording is about to drag. History is disabled, but ordinary canvas actions still accept real input, so the recorded drag runs against a changed document. The demo should keep live edits from changing the document during playback.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: playback guards the history panel alone
- confidence: sure

## Frame-per-event replay can turn two single clicks into a double-click
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:85 (ReplayApp)
- scenario: Record two clicks at the same point on a label, a second apart, so the editor stays closed. Check A frame per event and replay. The two synthesized releases are now only two frames apart, and their DOM timestamps are the dispatch times. The recognizer sees a double-click and opens the label editor even though the recorded input did not.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/baseline.ts, packages/replay/src/replay.ts
- size: design
- cause: frame pacing changes the timestamps used for gesture recognition
- confidence: sure

## Registry tabs overflow the inspector in a phone-width frame
- where: apps/guide-stoat/src/steps/49-registry/Registry.css:55 (.registry-side .registry-tabs)
- scenario: Open the example in a 320 CSS-pixel frame. The split leaves the inspector about 150 pixels, but Actions, Tools, and Bindings stay on one row with horizontal padding on each tab. The tab strip protrudes past the inspector instead of fitting or scrolling within it. The overflow rule on the tab panel applies only to the selected tab's content.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconstrained tab strip inside a narrowing pane
- confidence: likely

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
<!-- done: 5 findings, files read: 20 -->
