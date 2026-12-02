---
'@weasel-js/text': patch
---

A full text-layout array pool drops its least recently used lengths to make room.

Text whose length keeps changing goes on reusing arrays rather than allocating them every frame.

<!-- entry: fix perf -->
