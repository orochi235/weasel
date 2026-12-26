## Replaying a label edit loses the typed text
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:108 (ReplayApp)
- scenario: Record a double-click on a box label, replace its contents with ordinary text, commit, then replay. The Stoat preset opens a real text editor, but the input recorder filters ordinary text-field keystrokes and never captures the browser's text input. Restoring the document puts the old label back and replay cannot reproduce the replacement.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/recording.ts, packages/replay/src/recorder.ts
- size: design
- cause: text editing enabled on a surface recorded as gestures and shortcuts
- confidence: sure

## Live canvas edits change the document underneath a replay
- where: apps/guide-stoat/src/steps/50-replay/Replay.tsx:102 (ReplayApp)
- scenario: Start a recording with a pause followed by a drag, stop, then replay at recorded speed. During the pause, click another box and press Delete. The live canvas accepts the edit while replay is running, so the remaining recorded drag runs against a document and selection different from its baseline.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/recording.ts, apps/guide-stoat/src/steps/50-replay/baseline.ts
- size: design
- cause: playback and physical input share an enabled dispatcher
- confidence: sure

## The feature palette hides the player's only tool
- where: apps/guide-stoat/src/steps/48-feature/Feature.tsx:34 (PALETTE)
- scenario: Turn Editing off. The canvas mounts Hand through the view preset, but the palette includes only selection and box tools. The player opens with no selected tool and the palette provides no way to select Hand for primary-button drag panning.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: palette filter excludes view tools in both modes
- confidence: sure

## The runtime preset requires authoring packages in a standalone player
- where: apps/guide-stoat/src/steps/48-feature/runtime.ts:2 (stoatRuntime)
- scenario: Use the runtime preset and the chapter 51 viewer as the starting point for a standalone player. Installing the package that supplies its text painter also installs the editing package and the DOM text editor, even when the player only mounts the runtime preset. The repository requires displaying a document to avoid pulling in the composer's authoring dependencies.
- evidence: read
- severity: medium
- fix: packages/text-tools/package.json, packages/text-tools/src/node/textPainter.ts
- size: design
- cause: runtime text painter lives in a package with authoring dependencies
- confidence: sure

## Replay restores the document but loses the entered group
- where: apps/guide-stoat/src/steps/50-replay/baseline.ts:31 (baselineOf)
- scenario: Double-click to enter the opening Work/Done group before recording. Record moving Work, then press Escape to leave the group and stop. Replay starts outside that group, so pressing Work can target its parent group instead of moving the child as recorded. The entered-group store is session state and encoding the scene omits it.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx
- size: function
- cause: baseline omits the canvas's entered-group state
- confidence: sure

## Frame-per-event replay can turn separate clicks into a double-click
- where: apps/guide-stoat/src/steps/50-replay/recording.ts:81 (createRecorder.replay)
- scenario: Record two single clicks on the same group member more than a second apart, then replay with A frame per event on. On a normal display the synthetic releases are only a few frames apart, within the recognizer's double-click window, so replay can enter a group the original clicks merely selected.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx, packages/replay/src/replay.ts
- size: design
- cause: replay compresses the clock used to recognize gestures
- confidence: sure

## Replay drops a paste that inserted content during recording
- where: apps/guide-stoat/src/steps/50-replay/recording.ts:35 (createRecorder)
- scenario: Put an image on the system clipboard, record pasting it over the canvas, then replay. The draw preset accepts content from the native paste event, but the tape contains only the keyboard gesture and no paste event or image data. Dispatching synthetic keyboard events cannot trigger the browser's paste, so the image disappears when the baseline is restored and never returns.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/50-replay/Replay.tsx, packages/replay/src/recorder.ts, packages/replay/src/replay.ts
- size: design
- cause: native clipboard events and their payloads are outside the tape
- confidence: sure

## The registry canvas opens context menus without rendering them
- where: apps/guide-stoat/src/steps/49-registry/Registry.tsx:64 (RegistryApp)
- scenario: Select Start and right-click it to inspect the Paint menu row with Lock Paint on or off. The Stoat preset registers a box menu and the context-menu action opens it in the provider's menu store, but this app mounts no ContextMenuHost or menu bar to display it. The app can consume the context-menu gesture while showing no menu.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: menu definitions installed without a menu renderer
- confidence: sure

## The viewer installs the editing package through its icon table
- where: apps/guide-stoat/src/steps/51-viewer/Viewer.tsx:8 (Viewer)
- scenario: Package the viewer separately using its imports. Its only tool is Hand, but it imports the editor's complete icon table through the shared ICONS module. That table imports @weasel-js/ui-canvas/kit-icons, and the package manifest pulls in @weasel-js/editing. The viewer's controls can be supplied by the core and UI icon tables.
- evidence: read
- severity: low
- fix:
- size: line
- cause: viewer reuses the editor's icon registry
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

<!-- done: 9 findings, files read: 20 -->
