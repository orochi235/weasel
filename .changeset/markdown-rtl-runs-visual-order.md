---
'@weasel-js/text': minor
---

Canvas Markdown places right-to-left styled runs in visual order, so a bold Hebrew word followed by a plain one reads in the right order.

With a bidi engine registered (`registerBidi`), `layoutCanvasRuns` splits each line where its bidi level changes and lists its runs left to right, each with the `direction` it reads in; its new `direction` option (`'ltr'`, `'rtl'` or `'auto'`, the default) sets the paragraphs' base direction. `createMarkdownRenderer` takes it from the context's `direction` and paints each run under its own.

<!-- entry: fix visual api -->
