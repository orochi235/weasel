# apps.ui-lab_2 single-pass review

Reviewed the fifteen files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Spline gestures and geometry, badge parameter mapping, and lab setup | 1 |

## UILAB2-01 · P3 · Spline anchors can settle short of the release point

At `apps/ui-lab/src/badge/compose/splineActions.ts:97`, the drag commits the anchor from the last move callback and ignores the release coordinates. The dispatcher supplies pointer-up to the end callback separately. When the pointer is released at a different position from the last move sample, the anchor settles at the earlier position. That affects both ordinary drags and drags constrained to an axis.

Static review only. Stopped after one pass.
