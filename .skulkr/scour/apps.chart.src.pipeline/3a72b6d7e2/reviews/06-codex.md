# Single review pass for `apps.chart.src.pipeline`

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Reviewed the 10 assigned files in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Document commands, live parameter edits, and runner lifecycle | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A page command can save a live parameter preview

[pipelinePages.ts](apps/chart/src/pipeline/pipelinePages.ts#L20) · Low · Source-traced

Add Page and Delete Page build their next document from the displayed document, which can contain an uncommitted parameter preview. If either command runs while a preview is active, the document change records the page operation and the preview together, clears the preview base, and makes the preview part of the saved document. A subsequent cancel cannot restore the original parameter. The page command should commit its own page change independently of a provisional parameter edit.

No runtime tests were run.
