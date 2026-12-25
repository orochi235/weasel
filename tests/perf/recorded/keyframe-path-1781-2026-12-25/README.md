# The keyframe curve drawn a point per pixel, 2026-12-25

Scour fix 1781 splits a smooth keyframe segment by plot pixels, where it drew a fixed number of points. This measures
what the longer path costs to build and to hit-test on a pointer move.

- Node: keiei (Apple M2), one `onto do --kind bench --solo` job (6a639e36).
- `before` is `keyframeCurve.ts` at 6dc686be5e; `after` is the file at 8d5854a7db. Both run in one process, in 25 ABBA
  rounds per size, so each figure is the median of 50 samples.
- Workload: 20 keys with smooth bezier easings, one of them overshooting, and hit tests at 64 positions off every key.

| Plot | Points | Build the path | Hit test |
|---|---|---|---|
| 800 × 100 | 323 → 829 | 144.3 → 386.4 µs | 35.3 → 103.3 µs |
| 800 × 400 | 323 → 1,090 | 141.0 → 498.9 µs | 35.7 → 132.0 µs |

Every figure above is measured. Not measured: `keyframeHitAt` builds the segments again on every call, which is
probably most of the hit test's increase.

To rerun, copy the two `.ts.txt` files beside `packages/ui/src/components/CurveEditor/keyframeCurve.ts` without the
`.txt`, and run the test under the `weasel-ui` project. `run1.jsonl` holds the raw samples.
