---
'@weasel-js/ui': minor
---

`nestedPaintState` gives a custom paint row the value, Mixed, and Inherit the kit's own paint row shows

A renderer built on it lights Inherit for an inheriting fill or stroke, and reads Mixed where some nodes inherit.

```tsx
const { value, mixed, inherit } = nestedPaintState(ctx);
<PaintInput value={value} mixed={mixed} inherit={inherit} onChange={…} />
```

<!-- entry: api fix -->
