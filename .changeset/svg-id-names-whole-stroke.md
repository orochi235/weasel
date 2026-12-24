---
"@weasel-js/svg": patch
---

A path's id in an exported SVG names its whole drawing, so CSS or an animation on the id moves an outlined stroke with its fill

A path whose stroke is drawn by elements beside it (a nib, per-vertex widths, an inner or outer stroke, mid markers on a cut line) is written in a `<g>` that has the id, display, opacity, and fill. A selector that expected the id on a `<path>` finds a `<g>` for such a path. The animated writers warn and skip a stroke track on one.

<!-- entry: fix data visual behavior -->
