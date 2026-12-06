---
"@weasel-js/plot": patch
---

A gantt's Start column keeps a task's start when it is handed a value that is not text, such as `false` or a number, rather than making the task follow the one before.

<!-- entry: fix -->
