---
'@weasel-js/svg': minor
---

An SVG file keeps names, locks, generators, corners, text frames, pages, and backgrounds under the `wzs:` namespace, read back by default.

`parseSvg` always collects `wzs:`; `svgDocumentPages(parsed)` and `svgDocumentBackground(parsed)` read a file's page list and background color. `SCENE_META_NAMESPACES`, `sceneMetaOf`, `withSceneMeta`, and `generatorAttrs` read and write the vocabulary on a node.

<!-- entry: rank=10 new api data -->
