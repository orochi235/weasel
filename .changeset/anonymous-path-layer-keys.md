---
"@weasel-js/core": major
---

Anonymous paths use reserved animation keys so numeric node IDs can target their own paths.

Use pathLayerIndexKey(index) instead of String(index) when setting a color or trim override for an anonymous path.

<!-- entry: breaking api fix -->
