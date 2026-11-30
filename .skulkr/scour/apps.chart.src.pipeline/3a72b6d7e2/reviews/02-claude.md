## Play stays disabled when a mixed pipeline's audio fails to start while its image half plays
- where: apps/chart/src/pipeline/pipelineRun.ts:77 (usePipelineRun, Play command)
- scenario: a pipeline with image and audio stages; Run › Play starts the image runner, then `audio.wake().play()` rejects (an AudioContext that cannot start). The rejection is only `console.warn`ed. `playing()` is now true from the image runner alone, so Play is disabled and the audio cannot be retried without Pause first; nothing tells the user the audio half never started. Play should stay enabled for the half that is not playing (or the failure be reported through `reportFailure`).
- evidence: read
- severity: low
- size: function
- cause: "playing" answered for both halves at once
- confidence: likely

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
