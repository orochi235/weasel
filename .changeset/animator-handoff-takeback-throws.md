---
'@weasel-js/animator': patch
---

A compositor run whose target setter throws as it is taken back to the main thread now ends there, rather than staying active with nothing animating the element and reporting a completion at its old end time.

<!-- entry: fix -->
