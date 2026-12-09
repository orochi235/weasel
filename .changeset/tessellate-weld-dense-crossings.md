---
'@weasel-js/geom': patch
---

`tessellate` fills a nonzero path whose edges cross many times at one point far faster: 200 diameters through a common center take under a second, where they took 13.

<!-- entry: fix perf -->
