---
'@weasel-js/routing': patch
---

In a canvas with several views, an input keeps the deps and rules of the view it was routed to even when an action it reaches dispatches into another view.

<!-- entry: fix -->
