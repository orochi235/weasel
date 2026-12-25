---
"@weasel-js/animator": minor
"@weasel-js/ui": minor
---

Keyframes and curve control points take an optional `id`, which a drag follows through a copied or reordered list, so a drag whose key or point was replaced mid-gesture edits nothing.

A key or point without an `id` is followed as before: by its object, else by its place while the list keeps its length. `toClip` and `bindClip` carry a key's `id`.

<!-- entry: fix api -->
