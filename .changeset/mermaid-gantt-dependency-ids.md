---
'@weasel-js/diagram-formats': patch
---

Writing a Mermaid gantt keeps each dependency on the task it named: a reference no task holds stays unheld, and a later task sharing an id gets one of its own.

<!-- entry: fix data -->
