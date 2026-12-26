---
'@weasel-js/replay': minor
---

A recording session's `throttleMs` can be a function of the recording's profile, asked at each start.

```ts
createRecordingSession(host, { throttleMs: (profile) => (profile === 'full' ? 0 : undefined) });
```

`undefined` from the function keeps the recorder's 16 ms default.

<!-- entry: api -->
