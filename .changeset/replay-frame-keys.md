---
'@weasel-js/replay': patch
---

Recording a canvas inside a same-origin frame hears the frame's keys, and replay sends a recording's document keys to the canvas's own document.

<!-- entry: fix -->
