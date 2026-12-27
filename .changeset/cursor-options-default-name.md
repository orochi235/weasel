---
"@weasel-js/cursor": major
"@weasel-js/core": major
---

The bare `CursorForOptions` and `CursorGlyphOptions` types accept a `mark`, as the options of a glyph that can carry one.

Options typed with the bare name no longer pass to `cursorFor` or `cursorGlyph` for a glyph with no mark slot. Name the glyph, or use `BakeOptions`:

```ts
const options: CursorForOptions<'resize'> = { angle };
cursorFor('resize', options);
```

<!-- entry: breaking fix -->
