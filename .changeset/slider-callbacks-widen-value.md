---
'@weasel-js/ui': major
---

`Slider` types the thumbs it hands back with their value widened to a number, since an edit can write any number there

`onInput`, `onChange`, and the thumb `keyStep` and `renderReadout` receive `RetaggedThumb<T>`, newly exported: `T` with
`value: Retagged<T['value']>`. A plain `Thumb` or `Thumb<Tagged>` list keeps compiling with a plain `setState`. A thumb
type with a literal or branded value (`{ value: 0 | 100 }`) now receives `{ value: number }`, and its handler must
accept that:

```ts
onChange={(next) => setThumbs(next.map((t) => ({ ...t, value: t.value >= 50 ? 100 : 0 })))}
```

<!-- entry: breaking fix api -->
