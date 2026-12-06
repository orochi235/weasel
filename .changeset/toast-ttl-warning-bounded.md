---
'@weasel-js/ui': patch
---

The development warning for a `toast.ttlMs` kit setting not above 0 keeps one value per toast queue rather than every value it has warned of, so a setting that keeps changing no longer grows memory.

<!-- entry: fix -->
