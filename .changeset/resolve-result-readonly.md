---
"@weasel-js/font": major
---

Every field of a `ResolveResult` is read-only, nested ones included

`cachedFontVariant` hands back one frozen object per face, so a write to it threw at run time. TypeScript now refuses the
write. To change a result, build another:

```ts
const upright = { ...result, synthetic: { ...result.synthetic, italic: false } };
```

<!-- entry: breaking fix -->
