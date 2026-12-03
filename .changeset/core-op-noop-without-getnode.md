---
'@weasel-js/core': patch
---

Value ops through an adapter with no `getNode` report a no-op when `from` equals `to`, so history records no empty step.

<!-- entry: fix -->
