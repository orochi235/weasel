---
"@weasel-js/diagram": patch
---

Splitting many connectors across pages hands out their off-page refs in one pass, rather than rescanning the taken refs for each.

<!-- entry: perf -->
