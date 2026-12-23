---
'@weasel-js/devtools': major
---

`PageTransport` and `PanelTransport` hand their `onMessage` listeners `unknown`, since anything can post to a window. Check a message before reading it:

```ts
transport.onMessage((message) => {
  if (isPageMessage(message) && message.type === 'sup') show(message.roots);
});
```

`isDevtoolsEnvelope` narrows to the new `ReceivedDevtoolsEnvelope`, whose `message` is `unknown`, and `DevtoolsEnvelope` pairs each `side` with that side's messages. The in-page transports stay fully typed.

<!-- entry: breaking api -->
