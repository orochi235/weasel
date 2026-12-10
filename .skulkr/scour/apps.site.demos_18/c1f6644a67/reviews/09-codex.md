# Single review pass for `apps.site.demos.part6`

> Dealt by skulkr from a review of `apps.site.demos.part6`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 44 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo rendering helpers, multi-pass raster capture, and control state | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Dither export can combine art and a protection mask from different edits

[ditherDemoExport.ts](apps/site/demos/ditherDemoExport.ts#L91) · Low · Source-traced

The masking path reads the image first and then asynchronously warms and reads a separate frame for its protection mask. The helper has no revision check joining those reads. If a protected mark moves between them and the caller has not aborted the export, the new quiet zone can be applied to the old image, leaving the original mark unprotected. The demo's abort-on-change effect can discard a superseded result once the effect cleans up, but the helper itself does not enforce a consistent revision.

No runtime tests were run.
