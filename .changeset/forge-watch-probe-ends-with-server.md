---
'@weasel-js/forge': minor
---

A dev server's check for missing file events ends when the server closes. A `watchProbe({ probe })` of your own is given a `signal` that aborts then.

```ts
watchProbe({ probe: ({ signal }) => eventsArrive({ signal }) });
```

`WatchProbe` and `WatchProbeContext` type the function and what it is given.

<!-- entry: fix api -->
