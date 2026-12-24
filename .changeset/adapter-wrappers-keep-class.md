---
'@weasel-js/core': patch
---

An adapter wrapped by `animateOnSetPose` or `animateLifecycle` is still an `instanceof` its class, and throws on a write to a read-only member.

<!-- entry: fix -->
