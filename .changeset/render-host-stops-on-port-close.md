---
'@weasel-js/core': major
---

`hostSceneRender` stops when the page closes its `MessagePort`, so a load that page owed moves on to the next page's.

`RenderPort.addEventListener` and `removeEventListener` take `'close'` beside `'message'`. The host calls a listener only for an event of the type it added it for, so a port that hands every listener every message keeps working.

<!-- entry: api fix -->
