---
'@weasel-js/animator': patch
---

A spring or coast handed to the compositor that is still moving after 60 s carries on on the main thread and stops where the same animation on the main thread would, rather than stopping short at 60 s.

<!-- entry: rank=5 fix -->
