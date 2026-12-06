---
'@weasel-js/forge': patch
---

The API panel takes no TypeDoc comments from a mapped type that renames its keys with `as`, so a renamed prop's old docs no longer land on a same-named prop of the component's own.

<!-- entry: fix -->
