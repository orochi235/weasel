---
'@weasel-js/ui': minor
'@weasel-js/labkit': minor
'@weasel-js/theme': patch
---

A stanced panel, dialog, frame, callout or sidebar recolors the controls inside it when its theme declares `--wzl-stance-<stance>-accent`; a named tint still wins.

A stance with no accent of its own leaves its controls as they were. The accent tokens (`--wzl-accent` and its `-base`, `-strong`, `-soft`, `-hover` and `-fg` steps, and `--wzl-focus-ring`) are now registered as `<color>` custom properties, so a `var(--wzl-accent, …)` fallback no longer fires once these stylesheets load.

<!-- entry: new behavior -->
