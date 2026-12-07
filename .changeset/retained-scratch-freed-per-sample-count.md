---
'@weasel-js/renderer': patch
---

A retained surface composited from its kept pixels no longer holds its scratch buffer while other retained groups redraw, so a large multisampled scratch is freed once only single-sampled surfaces redraw.

<!-- entry: fix perf -->
