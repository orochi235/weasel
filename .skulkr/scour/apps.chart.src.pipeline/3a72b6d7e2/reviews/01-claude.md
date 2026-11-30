# Findings: apps.chart.src.pipeline

No defects found. Traced against the code they call: the editor's pick callbacks (`packages/diagram/src/effect/editorPicks.ts`: every pick calls both `onSelect` and `onSelectCluster`, so the workspace's stage, cluster and multi-picks stay consistent); `EffectEditorApi.cluster`, `dissolveCluster` and `addStage` (`EffectEditor.tsx`); `createSwapOp` and `history.apply` (the op is applied on push); `PropertyField`'s edit protocol; and `EffectParam.value` (a string, so the read-only field is typed correctly). Each candidate fell through:

- a picked stage or cluster removed by undo: `PipelineWorkspace` filters it out
- preview, commit and cancel ordering in `usePipelineDoc`
- `Run` pressed twice in a row before a rerender: the test card is released once the runner is idle
- an image or audio pick overtaken by a later one, or landing after unmount
- the Rack editor's `key` colliding with a look name: it can't

## Files read
apps/chart/src/pipeline/ParamPanel.tsx
apps/chart/src/pipeline/PipelineWorkspace.tsx
apps/chart/src/pipeline/StagePalette.tsx
apps/chart/src/pipeline/pipelineAudio.ts
apps/chart/src/pipeline/pipelineClusters.ts
apps/chart/src/pipeline/pipelineCommands.ts
apps/chart/src/pipeline/pipelineLook.ts
apps/chart/src/pipeline/pipelinePages.ts
apps/chart/src/pipeline/pipelineRun.ts
apps/chart/src/pipeline/usePipelineDoc.ts

<!-- done: 0 findings, files read: 10 -->
