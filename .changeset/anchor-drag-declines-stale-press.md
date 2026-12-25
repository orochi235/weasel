---
'@weasel-js/core': minor
'@weasel-js/path-tools': patch
---

An anchor drag declines when the open path switched or changed between the press and the drag threshold, instead of grabbing whatever anchor holds that index now

An anchor press records the edited path as the `editAnchors` dep gave it (`AnchorScratch.pressedPath`, read through the new optional `AnchorState.getEditablePath`).

<!-- entry: fix api -->
