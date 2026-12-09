# Single review pass for `apps.draw.src.dev`

> Dealt by skulkr from a review of `apps.draw.src.dev`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 40 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Inspector navigation, keyboard access, registry reflection, and toolkit controls | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. The hidden registry probe remains in the keyboard tab order

[registryProbe.tsx](apps/draw/src/dev/registryProbe.tsx#L139) · Low · Source-traced

The probe mounts a SceneCanvas inside a wrapper that is moved offscreen and marked aria-hidden. Its canvas still uses the default tab index of zero. Tabbing through a page that mounts the probe, such as Bundle Inspector or Assets, can therefore move focus to an invisible canvas that has been excluded from the accessibility tree.

No runtime tests were run.
