---
"@weasel-js/core": minor
---

Every sibling-package type that a core export's signature names can be imported from `@weasel-js/core`, such as `TileBox`, `CursorForOptions`, `CursorSizing` and `RegisterFontOutlinesOptions`.

They are type-only re-exports of the declaring package's own types (tiles, cursor, font, animator, geom, gestures, routing, modes, prefs-kernel and the rest), so `import type { TileBox } from '@weasel-js/core'` now works where it used to need the sibling package.

<!-- entry: api -->
