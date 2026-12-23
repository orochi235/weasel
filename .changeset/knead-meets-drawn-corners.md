---
"@weasel-js/geom": patch
"@weasel-js/path-tools": patch
---

Knead pushes a rounded or beveled corner as it is drawn, and leaves the path alone where only the cut-off point is under the brush. A corner the brush pushes becomes plain curves and loses its live radius; every other corner stays editable as a corner. `kneadPath` does the same.

<!-- entry: fix visual -->
