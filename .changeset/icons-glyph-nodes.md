---
'@weasel-js/icons': minor
---

`glyphNodes` (`@weasel-js/icons/mark`) resolves a glyph's SVG markup into parts a renderer other than SVG can draw.

Each `GlyphNode` is a group, a nested viewport, or a part, with its transform, opacity, and markup; a part has its outline as a `path` and its resolved fill and stroke as a `GlyphPaint`.

```ts
import { glyphNodes } from '@weasel-js/icons/mark';

const [part] = glyphNodes('<path d="M4 10h12" stroke-dasharray="4 4"/>');
```

<!-- entry: api new -->
