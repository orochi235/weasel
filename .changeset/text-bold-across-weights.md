---
'@weasel-js/text': minor
'@weasel-js/text-dom': patch
---

Cmd+B over a selection whose runs are all bold at different weights, 600 and 700 say, turns bold off, and `effectiveStyle` reports it bold.

`rangeWeight` and `effectiveRangeStyle` take the runs a range was read from as an optional last argument, and `rangeRendersBold` answers whether every run in a range renders bold.

<!-- entry: fix api -->
