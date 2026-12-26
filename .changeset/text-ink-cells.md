---
"@weasel-js/text": minor
"@weasel-js/renderer": minor
"@weasel-js/svg": minor
"@weasel-js/p-touch": minor
"@weasel-js/pdf": minor
---

A text draw command's `inkCells` draws some of its glyphs exactly where the whole text has them.

```ts
import { inkCellsOf } from '@weasel-js/text';

// The first two characters and the fifth, laid out, shaped, and kerned with the rest.
const some = { ...textCommand, inkCells: inkCellsOf([0, 1, 4]) };
```

Cells are counted across every line's `LaidOutLineBox.cells`. `paintRuns` and `cachedPaintRuns` take the same `inkCells`
option. SVG export writes the other characters unpainted.

<!-- entry: new api -->
