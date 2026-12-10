# apps.site.demos.part5_2 single-pass review

Reviewed the twelve files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo tool wiring, stroke sampling, animation, and presentation state | 1 |

## DEMO52-01 · P3 · The brush demo can leave dots in the middle of an erase stroke

The eraser checks each dot center against individual pointer samples at `apps/site/demos/SharedBrushSizeDemo.tsx:74`. If successive samples are more than two brush radii apart, a dot centered along the stroke between them can be outside both sample circles. That dot survives even though the stroke passed over it. This is most visible at small brush sizes and with fast pointer movement.

Evidence is from static inspection of the trail and hit test. Browser behavior was not tested. Stopped after the requested single pass.
