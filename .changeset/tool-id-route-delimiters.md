---
'@weasel-js/routing': patch
---

`defineTool` throws for an id holding `:`, `,`, `[`, or `]`, or edge whitespace, which a route naming the tool's channel could not be parsed from.

<!-- entry: fix -->
