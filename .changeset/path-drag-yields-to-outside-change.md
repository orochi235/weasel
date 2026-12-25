---
'@weasel-js/path-tools': minor
---

A path-edit drag writes nothing when something else changes the path while it runs, so an undo or an outside write mid-drag stands

This covers the anchor and handle drag, the segment bend, Sand, Tug, Poise, the spiro point insert, and the fillet drag. `pressedPathHolds(dep, id)` is exported beside `createPathEditPreview` for a custom drag that commits a whole path from its press.

<!-- entry: fix api -->
