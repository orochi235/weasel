# Single review pass for `apps.chart.src.part1`

> Dealt by skulkr from a review of `apps.chart.src.part1`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 28 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Workspace commands, page editing, persistence, and import/export | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A slower import can overwrite the result of a newer import

[importExport.tsx](apps/chart/src/importExport.tsx#L30) · Low · Source-traced

Import waits for the file read and document parsing before replacing the chart. The Import command remains available while those operations are pending, and each successful import replaces the chart independently. If a second import finishes before the first, it appears in the workspace but is then replaced by the older selection when that import finishes. The last file selected can therefore differ from the one left open.

No runtime tests were run.
