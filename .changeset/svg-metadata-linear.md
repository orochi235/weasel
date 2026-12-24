---
'@weasel-js/editing': patch
---

Pasting SVG that carries a copy of a long text full of `]]>` sequences reads its embedded payload in time proportional to its length.

<!-- entry: fix perf -->
