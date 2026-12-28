---
'@weasel-js/diagram': major
---

`foldSequenceText` takes whether the text editor wrote, so closing one that did not never undoes another edit.

Pass `onEnd`'s second argument, ahead of `commit`:

```ts
onEnd: (id, wrote) => foldSequenceText(scene, id, wrote, commit)
```

<!-- entry: breaking fix -->
