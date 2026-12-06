---
"@weasel-js/plot": patch
---

`setGanttExcludes` compares exclusions entry by entry, so replacing a date that holds a comma with its two halves takes effect.

<!-- entry: fix -->
