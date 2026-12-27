---
"@weasel-js/font": minor
---

`glyphPathData` in `@weasel-js/font/sfnt` answers a TrueType glyph's outline as SVG path data, by glyph id and with no parser.

```ts
import { glyphPathData, readGlyphs } from '@weasel-js/font/sfnt';

const glyphs = readGlyphs(sfnt);
const d = glyphs && glyphPathData(glyphs, glyphId, unitsPerEm); // in ems, y down, from the pen
```

It answers the empty string for a blank glyph, and `null` for one that cannot be read.

<!-- entry: new api -->
