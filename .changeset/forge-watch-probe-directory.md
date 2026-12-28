---
'@weasel-js/forge': minor
---

A `watchProbe({ probe })` of your own is given `in`, a directory on the filesystem the server's sources are on, to write its file under.

```ts
watchProbe({ probe: ({ in: dir, signal }) => eventsArrive(dir, signal) });
```

<!-- entry: fix api -->
