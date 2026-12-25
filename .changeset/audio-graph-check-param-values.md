---
"@weasel-js/audio": minor
---

`AudioGraph.check` and `apply` refuse a `set` value a built-in delay or reverb param refuses, such as a delay time past its longest, before any patch lands.

A def can take part through the new optional `GraphNodeDef.checkParam(param, value, rampMs)`, which throws what the param's setter would and writes nothing; `createInsertNode` takes one as its third argument. A def without it keeps the old behavior: its throwing write is skipped and the error rethrown after the rest apply.

<!-- entry: fix api -->
