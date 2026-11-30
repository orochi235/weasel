## Play stays disabled while one domain plays, so the other domain can never be started
- where: apps/chart/src/pipeline/pipelineRun.ts:73 (usePipelineRun, Play command)
- scenario: play an image-only pipeline (image runner playing), then add an audio stage from the palette. `playing()` is `r.state.playing || audio…`, so Run › Play is disabled and the new audio stages never start until the user pauses and plays again. The same happens the other way round (audio playing, image stages added), and when the audio half's `play()` rejected while the image half started. Play should be enabled while any domain the pipeline has is not playing, and start only that domain.
- evidence: read
- severity: low
- size: function
- cause: one "playing" flag for two runners
- confidence: sure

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

<!-- done: 1 findings, files read: 10 -->
