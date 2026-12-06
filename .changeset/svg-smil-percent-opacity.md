---
'@weasel-js/svg': patch
---

`parseSvg` imports a SMIL or CSS animation of an opacity written in percentages, such as `values="0%;100%"`, which it dropped as unreadable.

<!-- entry: fix -->
