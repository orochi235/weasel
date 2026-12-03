---
'@weasel-js/prefs': patch
---

`kitSettingsCssOptions(at)` names a selector outside `at` `data-wzl-app-<path>`, where it shared `data-wzl-kit-` with the selectors inside and a root `mode` met `kit.mode` as `data-wzl-kit-mode`.

<!-- entry: fix -->
