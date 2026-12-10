# Single review pass for `apps.site.demos.part1`

> Dealt by skulkr from a review of `apps.site.demos.part1`: the findings below are those in this part's files.

Snapshot `6d6307fe81b58c1492ed470f0426aefea8d1e915`. Scope is the 49 files assigned to this area in the regenerated partition.

| Pass | Focus | New | Distinct |
|---:|---|---:|---:|
| 1 | Demo input, dynamic layouts, playback state, and resize behavior | 1 | 1 |

Stopped at the requested one-pass limit.

### 1. Resizing the stage can move the picture-in-picture view beyond the canvas

[CanvasViewDemo.tsx](apps/site/demos/CanvasViewDemo.tsx#L114) · Low · Source-traced

The stage can shrink to 120 CSS pixels on either axis. The picture-in-picture view still uses a fixed 240 by 160 viewport. Below 168 pixels tall, the bottom-anchored view gets a negative top coordinate. At 120 pixels wide, the nested zoom viewport begins at canvas x=162, leaving it entirely outside the drawable stage. The demo loses an interactive view while the visible resize handle still allows that size.

No runtime tests were run.
