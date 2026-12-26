---
'@weasel-js/animator': patch
---

An animation whose start throws after joining the animator, from a host's frame request, is taken off again, so `isActive()` no longer stays true and a color cycle leaves no override behind.

<!-- entry: fix -->
