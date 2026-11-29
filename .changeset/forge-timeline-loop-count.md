---
'@weasel-js/forge': major
---

`useTimeline().loop` reads a pass count as the count, and `setLoop` and a declared `loop` take one.

`loop` is now `boolean | number`: `true` loops without end, `false` plays one pass, and a number is how many passes play. Code that stored it in a `boolean` widens the type:

```ts
const loop: boolean | number = useTimeline().loop;
```

<!-- entry: breaking api -->
