---
'@weasel-js/quantity': patch
---

`formatUnit` (and `formatScoped`, `formatAxes`) rounds a decimal half away from zero as written, as the `unit` display does: `1.005mm` at two places is `1.01mm`, where it read `1mm`.

<!-- entry: fix -->
