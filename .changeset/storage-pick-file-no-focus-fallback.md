---
'@weasel-js/storage': major
---

`pickFile` resolves with a file the browser takes a while to hand over, rather than resolving `null` once the window regains focus.

In a browser that never fires `cancel` on a file input, a canceled pick no longer resolves `null`: its promise stays pending. Code that awaited a canceled pick there to run cleanup should not count on it; the next user gesture still lets another pick open.

```ts
const file = await pickFile('.json'); // a cancel still resolves null where the browser fires `cancel`
```

<!-- entry: breaking fix behavior -->
