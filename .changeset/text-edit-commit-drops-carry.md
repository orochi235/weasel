---
'@weasel-js/text-dom': patch
---

Committing or canceling an edit that is waiting for a container, then reopening the same node before a render, opens it on the node's current text rather than on the edit that just ended.

<!-- entry: fix -->
