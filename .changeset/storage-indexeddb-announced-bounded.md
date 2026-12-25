---
'@weasel-js/storage': patch
---

An IndexedDB adapter's subscription keeps the values other tabs announce for 30 s at most while its read of the database fails or waits, so its memory stays bounded.

<!-- entry: fix perf -->
