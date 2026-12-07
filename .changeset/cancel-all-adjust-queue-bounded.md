---
'@weasel-js/animator': patch
---

Starting an animation on a target and calling `cancelAll` before a frame no longer grows an internal queue by one entry, holding the target, each time.

<!-- entry: fix perf -->
