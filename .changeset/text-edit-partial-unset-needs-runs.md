---
'@weasel-js/text-dom': patch
---

Turning a node's underline or script off over part of its text no longer removes it from the whole node in an editor without `setRuns`.

The toggle is declined there, as it is without `setStyle`; over the whole text it still applies.

<!-- entry: fix -->
