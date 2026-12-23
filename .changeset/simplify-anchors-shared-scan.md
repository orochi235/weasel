---
"@weasel-js/geom": patch
---

`simplifyAnchorsAt` reads a subpath's corners and straights once for all its selected runs, not once per run.

<!-- entry: fix perf -->
