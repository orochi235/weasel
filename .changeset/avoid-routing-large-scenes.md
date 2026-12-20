---
'@weasel-js/diagram': patch
---

Avoid routing on an edit or drag frame costs what the diagram costs, however many other nodes the document holds.

With 40 shapes and 40 connectors beside 50,000 other nodes, the routing pass after moving a shape takes 0.26 ms, from 1.86 ms. A `read` passed to `avoidSceneInput` or `installAvoidRouting` is asked again only about nodes the scene says changed, so its answer has to follow from the node alone, and a reader created anew for each call reads the whole scene.

<!-- entry: perf -->
