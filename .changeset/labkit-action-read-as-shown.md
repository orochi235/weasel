---
'@weasel-js/labkit': minor
---

An action in a labkit panel reads each setting as the panel shows it, so a prefs action's `read` gives an auto setting's value in effect and a default where nothing is held.

`ConfigActionContext` gains an optional `read` that labkit's panels and `sectionTree` always fill; a run called with only `{ path, config, setConfig }` still reads `config`.

<!-- entry: fix api -->
