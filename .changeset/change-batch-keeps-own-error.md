---
'@weasel-js/registry': patch
---

A batch that throws after changing something throws its own error, even when announcing the change throws too. The announcement's error goes to `console.error`.

<!-- entry: fix -->
