---
'@weasel-js/routing': patch
---

A drag still ends, its action's `onEnd` called, when the host's client-to-surface mapping throws on the release; that end carries no `screenDelta`, and the error is logged.

<!-- entry: fix -->
