---
'@weasel-js/ui': major
---

`Bar`'s `rootAttrs` and `Bar.Item`'s `attrs` take only attributes the bar leaves to you.

Their type is now `BarAttrs`: `data-*`, `id`, `title`, `dir`, `lang`, and any `aria-*` but `aria-label` and
`aria-orientation`. A `style`, `className`, or `role` there no longer type-checks; a string `style` was dropped by a
straight bar and threw on a curved one. Style the bar through `className` and name it with `label`:

```tsx
// Before
<Bar rootAttrs={{ style: 'gap: 4px', 'data-kind': 'tools' }}>
// After
<Bar className="tight" rootAttrs={{ 'data-kind': 'tools' }}>
```

<!-- entry: breaking api -->
