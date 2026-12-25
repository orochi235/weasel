---
'@weasel-js/path-tools': patch
---

Finishing a Knife cut with only its first point placed keeps that point, so the next click carries the cut on

Enter, or a double click that leaves one point, now cuts nothing and leaves the start where it was; Escape or Backspace still discards it. Before, the start point was silently thrown away.

<!-- entry: fix -->
