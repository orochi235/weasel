---
'@weasel-js/svg': major
---

A paint property animated on a group no longer reaches a child with a paint of its own: the child states its own value, as it does for the group's static paint.

`serializeSvg`'s `decorate` takes `paintedOf(id)`, the paint properties an animation sets on a group's `<g>`; the animated writers supply it.

<!-- entry: fix api data -->
