# Findings: apps.chart.src.pipeline

No defects found that I would defend to a fixer. Traced and cleared:

- Stage vs cluster picks: `useEditorPicks` (packages/diagram/src/effect/editorPicks.ts) calls `onSelect` and `onSelectCluster` together, so `pick` not clearing `pickedCluster` leaves no stale cluster for Ungroup.
- Rename group and string params: `useTextDraft` commits only on settle and only when the text changed, so no undo step per keystroke and no empty step.
- Late picks after unmount: `createLatest().take()` after `drop` is current again, but `chooseImage`'s result goes through `replace`, which closes it when unmounted, and `chooseSource` checks `mounted` before `take`.
- `readEffectDoc` keeps `pages` and every other field, so Open and autosave restore round-trip pages.
- Undo/Redo shortcuts in a text field: the keyboard channel skips editable targets.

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
