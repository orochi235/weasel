---
"@weasel-js/editing": major
---

Custom Boolean pieces identify their source by node ID.

Replace `source: index` with `sourceId: operands.sources[index].id`, or use the original node ID directly. A piece naming a node outside the operands causes the commit to return `operands-changed`.

<!-- entry: fix breaking api -->
