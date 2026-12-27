---
'@weasel-js/animator': minor
---

A nested timeline with `restores: true` gives its targets back what they showed before it once its `window` closes.

```ts
{ kind: 'timeline', at: 0, window: [0, 1000], restores: true, timeline: { tracks } }
```

Without it, a target keeps the last value the timeline moved it to, as before. A clip carries it as `ClipTimelineTrack.restores`.

<!-- entry: new api -->
