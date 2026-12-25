---
"@weasel-js/text": patch
---

The cheap text bound holds at most 64 faces' advance tables, so previewing many font weights no longer grows memory without end.

<!-- entry: fix perf -->
