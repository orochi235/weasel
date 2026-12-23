---
'@weasel-js/stroke': minor
---

`paintedMarkerParts(entry, stroke)` says whether a marker head's fill and outline put ink down under a stroke

A `'line'` paint, the default, draws nothing on a stroke with no paint:

```ts
import { getMarker, paintedMarkerParts } from '@weasel-js/stroke';

paintedMarkerParts(getMarker('dot')!, { width: 2 }); // { fill: false, outline: false }
```

<!-- entry: api -->
