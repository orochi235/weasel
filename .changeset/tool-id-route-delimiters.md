---
'@weasel-js/routing': patch
'@weasel-js/gestures': patch
---

A route can name a tool whose id holds `:` as a channel, as in `[stencil:box:engaged]`.

`defineTool` throws for an id holding `,`, `[`, `]`, or edge whitespace, which no route can name.

<!-- entry: fix -->
