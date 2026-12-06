---
'@weasel-js/forge': patch
---

The API panel no longer gives a prop the TypeDoc comment of a same-named prop that a `Pick` or `Omit` keyed by `keyof` leaves out.

It reads `keyof` of a type in the TypeDoc project, and takes no comments from a `Pick` or `Omit` whose keys it cannot read.

<!-- entry: fix -->
