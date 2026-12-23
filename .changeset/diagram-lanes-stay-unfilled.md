---
"@weasel-js/diagram": patch
---

Applying a theme leaves a pool's lanes without a fill, as a pool built in that theme has them.

A lane that an earlier theme change filled loses that fill at the next one, unless its `ownStyle` lists `'fill'`.

<!-- entry: fix visual -->
