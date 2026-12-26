---
'@weasel-js/ui': major
---

With `alpha`, a ColorField pick over a color it cannot read, such as `var(--fill)`, emits `#rrggbbaa` as documented, not `#rrggbb`

A caller that took six digits from such a pick as "leave the opacity alone" gets the opaque byte now:

```ts
// before: '#00ff00'
// after:  '#00ff00ff'
```

`PropertyField`'s color with a numeric `alpha` already reads this correctly and keeps its alpha until the slider moves.

<!-- entry: breaking fix -->
