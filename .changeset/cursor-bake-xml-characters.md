---
"@weasel-js/cursor": major
---

`bakeCursor` throws a `RangeError` for an accent `fill` holding a character XML forbids, and bakes a form feed in a path as a space

A form feed between path commands or in a `fill` now bakes into a readable image. A `fill` holding any other character XML 1.0 refuses (a C0 control other than tab, newline or carriage return, an unpaired surrogate, U+FFFE or U+FFFF) throws where it used to bake an image the browser could not read:

```ts
// Before: baked, and the browser showed the keyword fallback.
// Now: throws RangeError. Strip the character from the fill first.
bakeCursor({ ...glyph, paths: [{ role: 'accent', d, fill: 'red\u0001' }] });
```

<!-- entry: breaking fix -->
