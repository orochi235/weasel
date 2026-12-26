---
'@weasel-js/modes': major
---

A registered capability noun can no longer be changed in place, so every reader and subscriber of the noun registry sees the same noun

`registerCapabilityNoun` keeps a frozen copy of the noun it is given, and `CapabilityNoun`'s fields are `readonly`. Code that edited a noun in place registers a changed copy instead:

```ts
// before
capabilityNounOf('stoat:link.create')!.label = 'Connectors';
// after
registerCapabilityNoun({ ...capabilityNounOf('stoat:link.create')!, label: 'Connectors' });
```

<!-- entry: breaking fix -->
