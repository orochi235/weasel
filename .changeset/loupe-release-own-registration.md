---
'@weasel-js/labkit': patch
---

Releasing a loupe's mount removes only that mount, even when called twice or when another lens shares its sampler, so the remaining lens stays on and the eyedropper reads the newest one.

<!-- entry: fix -->
