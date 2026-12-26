---
"@weasel-js/geom": patch
---

A shifted track read open past its ends follows its base's continuation, spaced by its own length, and holds where it would fold.

Past a shifted partial ellipse it goes on round the shifted ellipse, past a shifted slice along the rest of the shifted path, and its open `nearest` searches that geometry.

<!-- entry: fix -->
