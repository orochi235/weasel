---
'@weasel-js/routing': patch
---

Releasing a `holdPreview` key runs nothing once the held action is muted while the key is down, and runs its replacement when one is registered meanwhile.

<!-- entry: fix -->
