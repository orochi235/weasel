---
'@weasel-js/text': patch
---

`layoutCanvasRuns` measures only the piece a line grew by at each wrap opportunity, so wrapping a long Markdown line no longer slows down with the square of its length.

<!-- entry: perf -->
