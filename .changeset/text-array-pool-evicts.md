---
'@weasel-js/text': patch
---

Text layout's array pool drops the lengths it has gone longest without using once it is full, so text whose length keeps changing goes on reusing arrays rather than allocating them every frame.

<!-- entry: fix perf -->
