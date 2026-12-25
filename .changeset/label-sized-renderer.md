---
"@weasel-js/text": minor
---

`renderLabel` sizes its pill from a `createMarkdownRenderer` result passed whole as `renderText`, so a multi-line label stays inside its background.

```ts
renderLabel(ctx, 'Name\nValue', x, y, { renderText: createMarkdownRenderer(ctx, 'Name\nValue', 13) });
```

<!-- entry: fix api -->
