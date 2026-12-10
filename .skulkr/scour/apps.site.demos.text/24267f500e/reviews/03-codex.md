# Single review pass for `apps.site.demos.part5`

> Dealt by skulkr from a review of `apps.site.demos.part5`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 49 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo state, scene lifecycle, storage, and SVG round trips | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. A parse error empties the SVG demo's last good scene

[SvgDemo.tsx](apps/site/demos/SvgDemo.tsx#L82) · Low · Source-traced

The demo intends to keep the last successfully parsed scene when the source is temporarily invalid. The SVG parser reports malformed XML by returning an error result with an empty node list. The demo lowers that result to an empty scene and treats it as a successful import. A typo in the source therefore clears both the preview and the export of the last valid scene while the parser warning is shown.

No runtime tests were run.
