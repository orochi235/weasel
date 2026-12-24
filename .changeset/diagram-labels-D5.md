---
"@weasel-js/diagram": patch
---

`diagramScene` draws two edges between the same ends that differ only in their end labels, rather than dropping the second.

An edge with end labels and no `id` gets a generated id that now includes them (`edgeIdOf` appends `:.<from>` and `:><to>`), so a host that stored such an id finds it under the new one; an edge without end labels keeps its id.

<!-- entry: fix data -->
