---
'@weasel-js/ui': patch
---

`BandEditor` builds its axis and track pointer in a hook of their own, and hands the strip its band handlers as `createBandCommands` names them; nothing a consumer sees changes.

<!-- entry: internal -->
