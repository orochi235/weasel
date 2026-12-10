# Single review pass for `apps.site.demos.part2`

> Dealt by skulkr from a review of `apps.site.demos.part2`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 49 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo controls, export lifecycle, and scene updates | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Selection export can crop the updated drawing to stale bounds

[ExportDemo.tsx](apps/site/demos/ExportDemo.tsx#L54) · Low · Source-traced

Selection mode passes a fixed rectangle computed before the export. If the user moves a selected shape during the export's asynchronous preparation, the exporter can retry against the new document revision while retaining that original rectangle. The resulting download can clip or omit the moved selection. The export API supports resolving selection bounds from the same revision it draws.

No runtime tests were run.
