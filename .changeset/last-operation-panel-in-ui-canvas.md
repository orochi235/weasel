---
'@weasel-js/ui': major
'@weasel-js/ui-canvas': minor
---

`LastOperationPanel` is in `@weasel-js/ui-canvas`, and no longer in `@weasel-js/ui`.

```ts
// before
import { LastOperationPanel } from '@weasel-js/ui/components/LastOperationPanel';
// after
import { LastOperationPanel } from '@weasel-js/ui-canvas/components/LastOperationPanel';
```

Its styles moved with it: load `@weasel-js/ui-canvas/style.css` beside `@weasel-js/ui/style.css`.

<!-- entry: breaking api -->
