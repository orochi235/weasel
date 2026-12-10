# Single review pass for `apps.site.demos.part3`

> Dealt by skulkr from a review of `apps.site.demos.part3`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 49 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo controls, asynchronous status, and viewport wiring | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. The Mermaid demo can show the previous diagram under the newly selected kind

[MermaidKindsDemo.tsx](apps/site/demos/MermaidKindsDemo.tsx#L27) · Low · Source-traced

Changing the kind updates the selected segment immediately, but the effect leaves the previous diagram and any previous error in place until the new read completes. While an asynchronous read is pending, a user can see the diagram for a different kind or an alert from the previous selection. The demo provides no loading indication for that interval.

No runtime tests were run.
