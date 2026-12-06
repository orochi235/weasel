---
"@weasel-js/plot": patch
---

`setGanttTaskTags` stores each tag once in its usual order even when the tags asked for match the task's own, so a task read with a repeated tag is tidied.

<!-- entry: fix -->
