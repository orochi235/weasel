---
"@weasel-js/text": minor
---

`isFullEm`, from `@weasel-js/text/line-break`, says whether a code point is a wide or fullwidth East Asian character.

```ts
import { isFullEm } from '@weasel-js/text/line-break';
isFullEm('漢'.codePointAt(0)!); // true
```

<!-- entry: api -->
