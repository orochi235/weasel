---
'@weasel-js/renderer': patch
---

A batched mesh mostly or wholly cut away by a clip no longer leaves its dropped vertices in the run, so dense meshes beside a clip stay under the per-draw vertex cap and upload only what they draw.

<!-- entry: fix perf -->
