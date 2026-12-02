---
'@weasel-js/animator': patch
---

A hold whose value throws as it is read weighs nothing from that read on, so the target no longer shows the hold's last value until the next frame retires it.

<!-- entry: fix -->
