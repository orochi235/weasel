---
'@weasel-js/diagram': minor
---

A connect over overlapping shapes lands on the topmost body it may connect to, passing over one with no shown port or one `canConnect` turns away.

`bodyAt` takes `accepts`, which passes over a body it turns away and leaves the one under it reachable.

<!-- entry: fix api -->
