---
'@weasel-js/text': patch
---

Laying out a very long text (more than 65,536 characters) no longer leaves layout scratch the size of that text, or its measured characters, held until the next layout.

<!-- entry: fix perf -->
