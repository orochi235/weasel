---
'@weasel-js/routing': patch
---

Beginning a UI-driven action again from one of its own callbacks leaves only the latest handle in flight

The earlier `beginUiOngoing` returns `null`, and what it started is ended.

<!-- entry: fix -->
