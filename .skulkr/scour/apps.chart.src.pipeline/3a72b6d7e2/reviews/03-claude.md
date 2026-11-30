# Findings: apps.chart.src.pipeline

No defects I would defend to a fixer. Candidates traced and ruled out:

- A stale cluster pick surviving a stage pick: `useEditorPicks.pick` (packages/diagram/src/effect/editorPicks.ts:28) calls both `onSelect` and `onSelectCluster` on every pick, so `PipelineWorkspace`'s cluster pick clears.
- Audio previews not reaching a runner made by `wake`: `useFollowAudioRunner` sets them in an effect (useFollowAudioRunner.ts:34).
- A source image never closed after unmount: the runner's `idle()` returns its run tail (runner/runner.ts:190), which settles.
- A string param or group rename recording one undo step per keystroke: `StringControl` commits through `useTextDraft`, not per keystroke.
- Delete Page disabled while a default page is drawn: `EffectEditor` draws no page when `doc.pages` is absent (EffectEditor.tsx:188).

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
