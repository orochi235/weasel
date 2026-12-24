---
"@weasel-js/diagram": minor
---

`fragmentTakesType` tells whether a sequence fragment can be changed to a type, so a picker can turn off the types it can't take.

```ts
fragmentTakesType(fragment, 'loop'); // false while the fragment has several sections
```

<!-- entry: new api -->
