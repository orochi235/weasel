---
'@weasel-js/devtools': minor
---

A devtools request the page refuses rejects with a `DevtoolsRequestError`, whose `code` is `NO_NODE` when the node is gone.

The page's `error` reply carries the same optional `code`. A page on an earlier version sends none, which leaves `code` undefined:

```ts
import { DevtoolsRequestError } from '@weasel-js/devtools';
import { NO_NODE } from '@weasel-js/devtools/protocol';

client.request(rootId, { type: 'get-node', nodeId }).catch((err) => {
  if (err instanceof DevtoolsRequestError && err.code === NO_NODE) forget(nodeId);
});
```

<!-- entry: api new -->
