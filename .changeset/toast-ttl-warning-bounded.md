---
'@weasel-js/ui': patch
---

The warning for a `toast.ttlMs` setting not above 0 remembers one value per toast queue. A setting that keeps changing no longer grows memory in development.

<!-- entry: fix -->
