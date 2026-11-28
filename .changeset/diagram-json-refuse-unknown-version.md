---
'@weasel-js/diagram-formats': patch
---

Diagram JSON refuses a version below 1 or not a whole number, such as `0` or `1.5`, rather than reading it as version 1.

<!-- entry: fix data -->
