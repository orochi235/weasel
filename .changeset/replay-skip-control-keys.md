---
'@weasel-js/replay': patch
---

The input recorder leaves out keys that a focused button, checkbox, select, or open menu takes for itself, so replaying them no longer triggers canvas shortcuts the user never reached.

<!-- entry: fix -->
