---
"@weasel-js/core": major
"@weasel-js/routing": major
"@weasel-js/editing": patch
"@weasel-js/kernel3d": patch
---

Insert previews share content across nested symmetry copies.

This is a breaking change for consumers of `copiesWithin` and the `insertPreview` overlay. Read or supply
`copyLevels` as arrays of affines, one array per container, outermost first. Each level lists additional
placements of the content inside it. Use `copyBoundsAtLevels` for bounds without expanding large sets of copies.

<!-- entry: breaking fix api -->
