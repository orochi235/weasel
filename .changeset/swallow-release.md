---
"@weasel-js/routing": minor
---

`swallowRelease` waits for a canceled press's release and swallows the click it raises

A gesture canceled with the pointer still down, by Escape or the window losing focus, leaves a release to come that would click whatever the press began on. `swallowRelease(origin, down, { onDone })` waits for that pointer's release, through Escape and blur, and swallows only that pointer's click. A new primary press of the same pointer type ends the wait. It returns a cancel for an owner to call when it unmounts.

```ts
onCancel: (reason) => {
  if (reason === 'escape' || reason === 'blur') waits.add(swallowRelease(button, down));
},
```

<!-- entry: api new -->
