---
'@weasel-js/animator': patch
---

`bindClip` refuses a clip whose `loop` is a count that is not whole, naming the field, rather than binding a clip that `animator.timeline` then throws on.

<!-- entry: fix -->
