---
"@weasel-js/geom": patch
---

`simplifyAnchorsAt` reads a subpath's corners and straights once for all its selected runs, so simplifying many separate runs on a long outline no longer slows down with the square of its length.

<!-- entry: fix perf -->
