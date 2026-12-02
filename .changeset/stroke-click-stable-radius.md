---
'@weasel-js/path-tools': patch
---

Snip, Reach, and the other stroke-click tools keep one tool across renders when `radiusPx` is an inline function, still reading its latest value on every click.

<!-- entry: perf -->
