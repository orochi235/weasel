---
'@weasel-js/forge': minor
---

A story's `play` receives an `abortSignal` that aborts when its run ends.

It aborts when another story run starts, when the story throws while rendering, and when the test ends. After that, a CSF `step` rejects and does not run its callback. A play that waits on something else can pass the signal along:

```ts
play: async ({ canvasElement, abortSignal }) => {
  await fetch('/ready', { signal: abortSignal });
  canvasElement.querySelector('button')?.click();
},
```

Code that builds a `PlayContext` itself passes one too.

<!-- entry: api -->
