# Findings: labkit.scene

## A scene trial's saved undo keeps guide and layer-list steps, so restoring it throws after a reload
- where: packages/labkit/src/scene/sceneTrialHistory.ts:78 (sceneTrialHistory, `serialize` / `restore`)
- scenario: a `<TrialSceneCanvas rulers>` trial. The user drags a guide off a ruler: `useTrialGuides.commit` records a `guidesStep` op (`name: TRIAL_GUIDES_OP`, no args) through `source.record`, which puts it on the scene's history. The same happens for a layer-list step (`TRIAL_LAYERS_OP`). The lab saves: `serializeTrials` stores `own: source.serialize()` raw, which is `scene.serializeHistory()` with that entry still in it. The trial's own history gets `withoutSessionSteps` in `savedTrialHistory`, and this path never does. On reload, `restore` calls `scene.restoreHistory(saved.history)` with the default `'strict'` recovery. The scene's op table knows only `TRIAL_EDIT_OP` (`trialEditKindOf`), so `rebuilt` throws `HistoryRestoreError` for `labkit:trialGuides`. What happens: the whole scene undo stack is lost, and the throw escapes the restore effect (`restoringOwnUndo` only wraps it in `try/finally`). What should happen: session steps are dropped from what is saved, as they are for the trial's own history, and every other entry restores.
- evidence: read (trialGuides.ts:54–63, savedUndo.ts:29–78, helpers.ts:42–62, history/src/restore.ts:15,136, historyFacade.ts:139–148)
- severity: high
- fix: packages/labkit/src/scene/sceneTrialHistory.ts, packages/labkit/src/state/savedUndo.ts (export `withoutSessionSteps`, or filter in `serialize`)
- size: function
- cause: own-history save path skips the session-step filter
- confidence: likely

## Reset, or another tab's write, landing while a journal is open throws out of useTrialScene's effect
- where: packages/labkit/src/scene/useTrialScene.ts:63 (useTrialScene, the `stored` effect)
- scenario: a path-tools outline gesture opens a journal on the scene mid-drag (`outlineSession.ts:46`, `history.beginJournal`). Another tab writes the trial, or a Reset arrives, so `state.scene` changes from outside. The effect calls `scene.loadState(...)`, and `refuseLoadMidEdit` throws ("cannot loadState while a journal is open"). The throw is uncaught inside a React effect, so the trial body errors out. What should happen: the outside load is deferred until the journal closes, or it cancels the open edit first, and never throws into React.
- evidence: read (core/scene/scene.ts:116–121, 222–226)
- severity: low
- fix: packages/labkit/src/scene/useTrialScene.ts
- size: function
- cause: loadState called without checking for an open edit or journal
- confidence: likely

## A slot tool the canvas registers later is never pushed, so the slot and the canvas stay out of step
- where: packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, `reported`)
- scenario: the slot names `pen`, and the canvas's registry does not hold it yet (for example, its `tools` prop gains `pen` after a config change). The first report skips the push because `pushTool` finds the id unregistered. When `pen` is registered, the canvas reports again with `active` unchanged. `before` is not null, so there is no push, and the `wanted` effect does not rerun because the slot has not changed. The palette keeps showing `pen` while the canvas runs `select`, until the user picks again. What should happen: a report whose registry now holds the slot's tool, with no request pending, pushes that tool.
- evidence: read
- severity: low
- size: function
- cause: push only on first report or slot change, not on registry change
- confidence: likely

## A canvas that opens with no active tool never moves the slot on its first pick
- where: packages/labkit/src/scene/useSceneToolSlot.ts:55 (useSceneToolSlot, `reported`)
- scenario: the canvas has no `defaultActiveTool` and no `select` in its registry, so `active` starts `null`. The user presses a canvas hotkey and `active` becomes `rect`. The report sees `before === null` and treats it as settling: it pushes the slot's tool. If the slot names some other registered tool, the canvas is forced back to it and the user's pick is undone. If the slot is `null`, the palette does not move. What should happen: once the canvas has reported, a change from `null` to a tool is a pick, and it moves the slot. Only `before === undefined`, the mount, should count as settling.
- evidence: read
- severity: low
- size: line
- cause: null treated the same as not-yet-reported
- confidence: likely

## Files read
packages/labkit/src/scene/TrialSceneCanvas.less
packages/labkit/src/scene/TrialSceneCanvas.stories.tsx
packages/labkit/src/scene/TrialSceneCanvas.tsx
packages/labkit/src/scene/index.ts
packages/labkit/src/scene/sceneResets.ts
packages/labkit/src/scene/sceneTrialHistory.ts
packages/labkit/src/scene/useSceneCamera.ts
packages/labkit/src/scene/useSceneRulers.tsx
packages/labkit/src/scene/useSceneToolSlot.ts
packages/labkit/src/scene/useTrialScene.ts
packages/labkit/src/scene/useTrialSceneReset.ts

<!-- done: 4 findings, files read: 11 -->
