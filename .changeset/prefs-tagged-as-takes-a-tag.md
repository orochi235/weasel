---
'@weasel-js/prefs-kernel': minor
---

`prefTaggedAs` takes anything with a `tag`, not a whole `PrefUnion`

It reads only the union's `tag`, so a caller building a union's default before the union exists, as labkit's `f.union` does, passes `{ tag }` with no cast.

<!-- entry: api -->
