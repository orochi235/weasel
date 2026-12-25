---
"@weasel-js/stroke": patch
---

`strokeToPath` finishes, and answers a clean outline, for a dash whose caps cover the gaps between its dashes.

Round-capped dashes less than about a twelfth of the width apart outline as one, since the gap left between them is finer than the outline's own caps are drawn.

<!-- entry: rank=10 fix perf -->
