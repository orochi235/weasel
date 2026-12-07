---
'@weasel-js/text-dom': patch
---

A carriage return at the end of edited text keeps its own line while the caret sits after it, rather than collapsing as if it began a CRLF.

<!-- entry: fix -->
