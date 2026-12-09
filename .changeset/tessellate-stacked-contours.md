---
'@weasel-js/geom': patch
---

`tessellate` fills a path of many separate contours stacked in one column in time that grows with the contour count, where it grew with its square: 20,000 stacked rectangles take a tenth of a second.

<!-- entry: fix perf -->
