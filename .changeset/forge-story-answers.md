---
'@weasel-js/forge': major
---

A `LoadedStory` says its schema's answers moved through `answers`, which names the trial, in place of `onAnswersStale`.
A story loader that gave `onAnswersStale` gives `answers` instead. `trialId` is `null` for a story rendered outside a lab, as in an isolated story's frame:

```ts
// before
onAnswersStale: (listener) => moved.subscribe(listener),
// after
answers: { subscribe: (trialId, listener) => moved.subscribe(trialId, listener), version: (trialId) => held.get(trialId) },
```

`LoadedStory.timeline` is handed the trial asking as a second argument.

<!-- entry: breaking api -->
