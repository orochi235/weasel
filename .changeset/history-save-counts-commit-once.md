---
'@weasel-js/history': patch
---

A history saved while a journal is suspended holds each edit once, including one another journal committed or `recordEntry` recorded meanwhile, even when saved from inside a listener.

<!-- entry: fix data -->
