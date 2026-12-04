---
'@weasel-js/path-tools': minor
---

Create Outlines and Outline Stroke work over a canvas's scene with no adapter of the app's own: the outlines preset publishes one.

A source that becomes one path is replaced by it, keeping its label and other data less its content; one that becomes several becomes a group of them, and the group keeps that data. `createSceneOutlinesAdapter` and `useCreateOutlinesAdapterDepSource` are exported; `useCreateOutlinesAdapter` still replaces it.

<!-- entry: rank=5 new api -->
