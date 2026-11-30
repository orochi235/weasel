# Findings: tiles

## A deferred bake's edit record can be trimmed away, so a payload baked before an edit lands fresh and is never rebaked
- where: packages/tiles/src/pyramid.ts:177 (trimInFlight), with arrive at :164
- scenario: a tile's bake answers null at frame f (the record goes in `inFlight`). The view pans away so the key is not asked again, and later bakes push `inFlight` past `max(2 * workingSet, minCount)`. An edit meeting the tile sets the record's `dirtiedAt`. Then the oldest records are trimmed, this one among them. When the view comes back and `bake(key)` hands over the payload the caller finished before the edit, `arrive` finds no record and puts it as fresh (`stale: false`). The tile shows content from before the edit until some later edit happens to meet it. It should land stale and be rebaked, as it does when the record survives. This takes many outstanding async bakes, for example a long pan with slow bakes.
- evidence: read
- severity: low
- size: function
- cause: forgetting an in-flight record also forgets its dirt
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 1 findings, files read: 5 -->
