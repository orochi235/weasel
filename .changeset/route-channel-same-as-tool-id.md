---
'@weasel-js/gestures': major
---

A route's phase slot refuses a channel no tool can register, such as `[[rect:initial]`, which used to read as an idle-only route that always matched

`channelIdProblem(id)` and `reservedIdProblem(id)` are new: each answers why an id cannot be a channel, or a registered
tool or action id, or `undefined` when it can. `parseRoute` and `defineTool` both ask `channelIdProblem`, so a
route can name exactly the channels a tool can register. A route naming a channel that holds `[`, `,`, or `]`, or has edge
whitespace, now throws; no tool could have that id, so such a route never matched a real tool:

```ts
parseRoute('[[rect:initial] click');   // throws: channel "[rect" holds "["
channelIdProblem('editor:pen');        // undefined: a ':' reads back
```

<!-- entry: breaking fix api -->
